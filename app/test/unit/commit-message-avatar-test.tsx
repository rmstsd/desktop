import assert from 'node:assert/strict'
import { after, before, describe, it, mock } from 'node:test'
import '../helpers/ui/setup'
import { fireEvent, render, waitFor, within } from '@testing-library/react'
import { ConfigProvider } from 'antd'
import type { FormEvent } from 'react'
import { Repository } from '../../src/models/repository'
import { desktopConfigProviderProps } from '../../src/ui/lib/antd-theme'

describe('提交作者信息浮层', () => {
  let CommitMessageAvatar: typeof import('../../src/ui/changes/commit-message-avatar').CommitMessageAvatar

  before(async () => {
    mock.module('../../src/lib/git/config.ts', {
      namedExports: { getConfigValue: async () => null },
    })
    CommitMessageAvatar = (
      await import('../../src/ui/changes/commit-message-avatar')
    ).CommitMessageAvatar
  })
  after(() => mock.restoreAll())

  function setup(warningType: 'none' | 'misattribution' = 'none') {
    const repository = new Repository('/repo', 1, null, false)
    const email = 'author@example.org'
    const accountEmails = ['verified@example.org', 'other@example.org']
    const onOpenGitSettings = mock.fn()
    const onOpenRepositorySettings = mock.fn()
    const onUpdateEmail = mock.fn()
    const onSubmit = mock.fn((event: FormEvent) => event.preventDefault())
    const onReset = mock.fn()
    const view = (isActive: boolean) => (
      <ConfigProvider {...desktopConfigProviderProps}>
        <form onSubmit={onSubmit} onReset={onReset}>
          <CommitMessageAvatar
            user={{
              name: '测试作者',
              email,
              avatarURL: undefined,
              endpoint: null,
            }}
            email={email}
            accounts={[]}
            accountEmails={accountEmails}
            preferredAccountEmail={accountEmails[0]}
            isEnterpriseAccount={false}
            repository={repository}
            branch="main"
            warningType={warningType}
            isActive={isActive}
            onOpenGitSettings={onOpenGitSettings}
            onOpenRepositorySettings={onOpenRepositorySettings}
            onUpdateEmail={onUpdateEmail}
          />
        </form>
      </ConfigProvider>
    )
    const ui = render(view(true))
    const avatar = ui.getByRole('button')
    const popup = () =>
      document.querySelector<HTMLElement>(
        '.ant-popover.commit-message-avatar-overlay:not(.ant-popover-hidden)'
      )
    const open = async () => {
      fireEvent.click(avatar)
      return waitFor(() => {
        const element = popup()
        assert.ok(element)
        return element
      })
    }
    const closed = () => waitFor(() => assert.ok(!popup()))
    const assertFormUntouched = () => {
      assert.equal(onSubmit.mock.callCount(), 0)
      assert.equal(onReset.mock.callCount(), 0)
    }
    return {
      avatar,
      open,
      closed,
      assertFormUntouched,
      onOpenGitSettings,
      onOpenRepositorySettings,
      onUpdateEmail,
      setActive: (active: boolean) => ui.rerender(view(active)),
    }
  }

  it('作者浮层挂在表单外并朝上弹出，取消、再次点击头像和点击外部可关闭', async () => {
    const { avatar, open, closed, assertFormUntouched } = setup()
    assert.equal(avatar.title, '查看提交作者信息')
    const panel = await open()
    assert.ok(!panel.closest('form'))
    assert.ok(panel.classList.contains('ant-popover-placement-top'))
    assert.ok(within(panel).getByText('以 测试作者 的身份提交'))
    assert.ok(within(panel).getByText('author@example.org'))
    fireEvent.click(within(panel).getByRole('button', { name: '取消' }))
    await closed()
    await open()
    fireEvent.click(avatar)
    await closed()
    await open()
    fireEvent.mouseDown(document.body)
    await closed()
    assertFormUntouched()
  })

  it('浮层内按 Escape 关闭并将焦点还给头像', async () => {
    const { avatar, open, closed, assertFormUntouched } = setup()
    const cancel = within(await open()).getByRole('button', { name: '取消' })
    cancel.focus()
    fireEvent.keyDown(cancel, { key: 'Escape' })
    await closed()
    assert.ok(document.activeElement === avatar)
    assertFormUntouched()
  })

  it('分别打开 Git 设置和仓库设置，不提交或重置提交表单', async () => {
    const {
      open,
      closed,
      assertFormUntouched,
      onOpenGitSettings,
      onOpenRepositorySettings,
    } = setup()
    fireEvent.click(within(await open()).getByText('打开 Git 设置'))
    await closed()
    assert.equal(onOpenGitSettings.mock.callCount(), 1)
    assert.equal(onOpenRepositorySettings.mock.callCount(), 0)
    fireEvent.click(within(await open()).getByText('仓库设置'))
    await closed()
    assert.equal(onOpenRepositorySettings.mock.callCount(), 1)
    assertFormUntouched()
  })

  it('邮箱警告支持忽略或更换邮箱，提交期间关闭并禁止打开', async t => {
    // rc-select 创建的消息端口在 Node 中需要主动关闭。
    const { MessageChannel } = globalThis
    class TestMessageChannel extends MessageChannel {
      public constructor() {
        super()
        t.after(() => {
          this.port1.close()
          this.port2.close()
        })
      }
    }
    Object.assign(globalThis, { MessageChannel: TestMessageChannel })
    t.after(() => {
      Object.assign(globalThis, { MessageChannel })
    })
    const {
      avatar,
      open,
      closed,
      setActive,
      assertFormUntouched,
      onUpdateEmail,
    } = setup('misattribution')
    fireEvent.click(within(await open()).getByText('忽略'))
    await closed()
    assert.equal(onUpdateEmail.mock.callCount(), 0)
    const panel = await open()
    fireEvent.mouseDown(within(panel).getByRole('combobox'))
    const option = await within(document.body).findByTitle('other@example.org')
    fireEvent.pointerDown(option)
    fireEvent.mouseDown(option)
    fireEvent.click(option)
    assert.ok(panel.isConnected)
    fireEvent.click(within(panel).getByText('更新邮箱'))
    await closed()
    assert.deepEqual(
      onUpdateEmail.mock.calls.map(c => c.arguments),
      [['other@example.org']]
    )
    await open()
    setActive(false)
    await closed()
    fireEvent.click(avatar)
    await closed()
    assertFormUntouched()
  })
})

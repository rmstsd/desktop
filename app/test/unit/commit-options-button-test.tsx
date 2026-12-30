import assert from 'node:assert/strict'
import { after, before, describe, it, mock } from 'node:test'
import '../helpers/ui/setup'
import { fireEvent, render, waitFor, within } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { CommitOptionsButton } from '../../src/ui/changes/commit-options-button'

describe('配置提交选项', () => {
  // 让 rc-overflow 使用动画帧，避免 Node 的消息端口在菜单关闭后阻止退出。
  const { MessageChannel } = globalThis
  before(() => {
    Object.assign(globalThis, { MessageChannel: undefined })
  })
  after(() => {
    Object.assign(globalThis, { MessageChannel })
  })

  function setup(
    options: Partial<ComponentProps<typeof CommitOptionsButton>> = {}
  ) {
    const onChange = mock.fn()
    const view = (disabled: boolean) => (
      <CommitOptionsButton
        disabled={disabled}
        skipCommitHooks={false}
        signOffCommits={true}
        allowEmptyCommit={false}
        canPushAfterCommit={true}
        {...options}
        onChange={onChange}
      />
    )
    const ui = render(view(false))
    const button = ui.getByRole('button', { name: '配置提交选项' })
    const open = async () => {
      fireEvent.click(button)
      return within(await ui.findByRole('menu'))
    }
    const closed = () => waitFor(() => assert.ok(!ui.queryByRole('menu')))
    const setBusy = (busy: boolean) => ui.rerender(view(busy))
    return { button, open, closed, onChange, setBusy }
  }

  it('按当前配置勾选，点击整行只切换该项并收起菜单', async () => {
    const { button, open, closed, onChange } = setup()
    const menu = await open()
    assert.equal(menu.getAllByRole('menuitem').length, 2)
    const signOff = menu.getByRole('menuitem', { name: /Signed-off-by/ })
    assert.ok(within(signOff).getByRole('checkbox', { checked: true }))
    fireEvent.click(signOff)
    await closed()
    assert.equal(onChange.mock.callCount(), 1)
    assert.deepEqual(onChange.mock.calls[0].arguments[0], {
      signOffCommits: false,
    })
    assert.ok(document.activeElement === button)
  })

  it('禁用提交后推送时仍可选择允许空提交', async () => {
    const onPush = mock.fn()
    const { open, closed, onChange } = setup({
      onPushAfterCommitChanged: onPush,
      canPushAfterCommit: false,
      showAllowEmptyCommitOption: true,
    })
    const menu = await open()
    fireEvent.click(menu.getByText('提交后推送'))
    assert.equal(onPush.mock.callCount(), 0)
    fireEvent.click(menu.getByText('允许空提交'))
    await closed()
    assert.deepEqual(onChange.mock.calls[0].arguments[0], {
      allowEmptyCommit: true,
    })
  })

  it('空格键切换当前选项并收起菜单', async () => {
    const { open, closed, onChange } = setup()
    const menu = await open()
    const hooks = menu.getByRole('menuitem', { name: '跳过 Git 钩子' })
    hooks.focus()
    fireEvent.keyDown(hooks, { key: ' ', code: 'Space', which: 32 })
    await closed()
    assert.deepEqual(onChange.mock.calls[0].arguments[0], {
      skipCommitHooks: true,
    })
  })

  it('回车切换提交后推送并阻止按键再次激活齿轮', async () => {
    const onPush = mock.fn()
    const { button, open, closed, onChange } = setup({
      onPushAfterCommitChanged: onPush,
    })
    const menu = await open()
    const push = menu.getByRole('menuitem', { name: '提交后推送' })
    push.focus()
    const allowDefault = fireEvent.keyDown(push, { key: 'Enter', keyCode: 13 })
    await closed()
    assert.equal(allowDefault, false)
    assert.equal(onPush.mock.callCount(), 1)
    assert.equal(onChange.mock.callCount(), 0)
    assert.ok(document.activeElement === button)
  })

  it('按 Escape 关闭菜单并恢复焦点，不改变选项', async () => {
    const { button, open, closed, onChange } = setup()
    const menu = await open()
    const item = menu.getByRole('menuitem', { name: '跳过 Git 钩子' })
    item.focus()
    fireEvent.keyDown(item, { key: 'Escape', which: 27, keyCode: 27 })
    await closed()
    assert.equal(onChange.mock.callCount(), 0)
    assert.ok(document.activeElement === button)
  })

  it('提交期间关闭菜单，提交结束后不会重新弹出', async () => {
    const { button, open, closed, setBusy } = setup()
    await open()
    setBusy(true)
    await closed()
    fireEvent.click(button)
    await closed()
    setBusy(false)
    await closed()
  })
})

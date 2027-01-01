import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { beforeEach, describe, it, type TestContext } from 'node:test'
import '../helpers/ui/setup'
import { fireEvent, render, waitFor, within } from '@testing-library/react'
import { ConfigProvider } from 'antd'
import { ipcRenderer } from 'electron'
import { useState, type ReactElement } from 'react'
import { gitHubRepoFixture } from '../helpers/github-repo-builder'
import { createMockAPIRepository } from '../helpers/mock-api'
import { createMockDispatcher } from '../helpers/mock-dispatcher'
import { Account } from '../../src/models/account'
import { Branch, BranchType } from '../../src/models/branch'
import { CloneRepositoryTab } from '../../src/models/clone-repository-tab'
import { Commit } from '../../src/models/commit'
import { CommitIdentity } from '../../src/models/commit-identity'
import { PopupType } from '../../src/models/popup'
import { PullRequest, PullRequestRef } from '../../src/models/pull-request'
import { Repository } from '../../src/models/repository'
import { desktopConfigProviderProps } from '../../src/ui/lib/antd-theme'
import { DialogStackContext } from '../../src/ui/window/modal-host'
import { AddExistingRepository } from '../../src/ui/add-repository/add-existing-repository'
import { PushBranchCommits } from '../../src/ui/branches/push-branch-commits'
import { ConfirmCommitFilteredChanges } from '../../src/ui/changes/confirm-commit-filtered-changes-dialog'
import { CloneRepository } from '../../src/ui/clone-repository/clone-repository'
import { DeleteTag } from '../../src/ui/delete-tag/delete-tag-dialog'
import { InitializeLFS } from '../../src/ui/lfs/initialize-lfs'
import { PullRequestComment } from '../../src/ui/notifications/pull-request-comment'
import { ConfirmRemoveRepository } from '../../src/ui/remove-repository'
import { WarningBeforeReset } from '../../src/ui/reset/warning-before-reset'
import { AddSSHHost } from '../../src/ui/ssh/add-ssh-host'
import { SSHKeyPassphrase } from '../../src/ui/ssh/ssh-key-passphrase'

function renderDialog(dialog: ReactElement) {
  return render(
    <ConfigProvider {...desktopConfigProviderProps}>
      <DialogStackContext.Provider value={{ isTopMost: true }}>
        {dialog}
      </DialogStackContext.Provider>
    </ConfigProvider>
  )
}

describe('Git 操作弹窗', () => {
  beforeEach((t: TestContext) => {
    // Ant Design 表单重置时创建的消息端口需要在 Node 测试结束后关闭。
    class FormMessageChannel extends MessageChannel {
      public constructor() {
        super()
        t.after(() => {
          this.port1.close()
          this.port2.close()
        })
      }
    }
    t.mock.method(globalThis, 'MessageChannel', FormMessageChannel)
    const getStyle = window.getComputedStyle.bind(window)
    t.mock.method(globalThis, 'getComputedStyle', (element: Element) =>
      getStyle(element)
    )
    Object.assign(window, {
      matchMedia: () => ({
        matches: false,
        addEventListener() {},
        removeEventListener() {},
      }),
    })
  })

  it('移除仓库时明确保留磁盘文件，取消不触发移除', async t => {
    const repository = new Repository('C:\\work\\repo', 1, null, false, '示例项目')
    const onConfirmation = t.mock.fn(async () => {})
    const onDismissed = t.mock.fn()
    const ui = renderDialog(
      <ConfirmRemoveRepository
        repository={repository}
        onConfirmation={onConfirmation}
        onDismissed={onDismissed}
      />
    )
    assert.ok(ui.getByText('示例项目'))
    assert.ok(ui.getByText('C:/work/repo'))
    assert.ok(ui.getByText('不会删除或移动磁盘上的任何文件'))
    assert.equal(ui.queryByRole('checkbox'), null)
    fireEvent.click(ui.getByRole('button', { name: '取消' }))
    assert.equal(onDismissed.mock.callCount(), 1)
    assert.equal(onConfirmation.mock.callCount(), 0)
    fireEvent.click(ui.getByRole('button', { name: '仅从列表中移除' }))
    await waitFor(() => assert.equal(onDismissed.mock.callCount(), 2))
    assert.deepEqual(onConfirmation.mock.calls.map(c => c.arguments), [[]])
  })

  it('添加本地仓库时路径和选择按钮同属一个表单项，校验提示跟随路径更新', async t => {
    const path = resolve('nonexistent-repository-for-dialog-test')
    const showPopup = t.mock.fn(async () => {})
    const onDismissed = t.mock.fn()
    t.mock.method(ipcRenderer, 'invoke', async (channel: string) => {
      assert.equal(channel, 'show-open-dialog')
      return path
    })
    const ui = renderDialog(
      <AddExistingRepository
        path="initial"
        dispatcher={createMockDispatcher({ showPopup })}
        onDismissed={onDismissed}
      />
    )
    const input = ui.getByLabelText('本地路径')
    assert.ok(input instanceof HTMLInputElement)
    assert.equal(input.value, 'initial')
    const item = input.closest('.ant-form-item')
    assert.ok(item instanceof HTMLElement)
    const choose = within(item).getByRole('button', { name: '选择' })
    const submit = ui.getByRole('button', { name: '添加仓库' })

    fireEvent.change(input, { target: { value: '' } })
    fireEvent.click(submit)
    await within(item).findByText('请输入或选择仓库路径。')
    await waitFor(() => assert.equal(document.activeElement === input, true))
    fireEvent.click(choose)
    await waitFor(() => assert.equal(input.value, path.replaceAll('\\', '/')))
    await waitFor(() => assert.ok(!ui.queryByText('请输入或选择仓库路径。')))
    assert.equal(onDismissed.mock.callCount(), 0)
    fireEvent.click(submit)
    const create = await within(item).findByRole('button', { name: '新建仓库' })
    assert.equal(onDismissed.mock.callCount(), 0)
    fireEvent.click(create)
    assert.deepEqual(showPopup.mock.calls[0].arguments, [
      { type: PopupType.CreateRepository, path },
    ])
    assert.equal(onDismissed.mock.callCount(), 1)
  })

  it('克隆仓库的两页分别保留路径，列表和路径选择器在页脚上方独立布局', async t => {
    const directory = resolve('clone-dialog-test')
    const displayDirectory = directory.replaceAll('\\', '/')
    localStorage.setItem('last-clone-location', directory)
    t.after(() => localStorage.removeItem('last-clone-location'))
    const account = Account.anonymous()
    const repositories = [createMockAPIRepository()]
    const props = {
      accounts: [account],
      selectedAccount: account,
      apiRepositories: new Map([[account, { repositories, loading: false }]]),
      dispatcher: createMockDispatcher({}),
      initialURL: null,
      onDismissed: t.mock.fn(),
      onRefreshRepositories: t.mock.fn(),
      isTopMost: true,
    }
    function Dialog() {
      const [tab, setTab] = useState(CloneRepositoryTab.Generic)
      return (
        <CloneRepository {...props} selectedTab={tab} onTabSelected={setTab} />
      )
    }
    const ui = renderDialog(<Dialog />)
    const path = () => {
      const input = ui.getByLabelText('本地路径')
      assert.ok(input instanceof HTMLInputElement)
      return input
    }
    const content = path().closest('.dialog-content')
    assert.ok(content instanceof HTMLElement)
    assert.ok(!content.contains(ui.getByRole('button', { name: '克隆' })))
    await waitFor(() => assert.equal(path().value, displayDirectory))
    const url = ui.getByLabelText('仓库 URL 或用户名/仓库名')
    fireEvent.change(url, { target: { value: 'owner/demo' } })
    assert.equal(path().value, displayDirectory + '/demo')

    fireEvent.click(ui.getByRole('tab', { name: 'GitHub' }))
    const list = content.querySelector('.clone-github-repository-list')
    assert.ok(list?.querySelector('.filter-list-container'))
    assert.ok(!list.contains(path()))
    assert.equal(path().value, displayDirectory)
    fireEvent.click(ui.getByRole('tab', { name: '仓库 URL' }))
    assert.equal(path().value, displayDirectory + '/demo')
    fireEvent.click(ui.getByRole('button', { name: '取消' }))
    assert.equal(props.onDismissed.mock.callCount(), 1)
  })

  it('删除标签的页脚使用标准按钮，默认聚焦取消，明确确认后才删除', async t => {
    const repository = new Repository('/repo', 1, null, false)
    const deleteTag = t.mock.fn(async () => {})
    const onDismissed = t.mock.fn()
    const ui = renderDialog(
      <DeleteTag
        repository={repository}
        tagName="v1"
        dispatcher={createMockDispatcher({ deleteTag })}
        onDismissed={onDismissed}
      />
    )
    const cancel = ui.getByRole('button', { name: '取消' })
    const confirm = ui.getByRole('button', { name: '删除' })
    assert.ok(cancel.matches('.dialog-footer .ant-btn-default'))
    assert.ok(confirm.matches('.dialog-footer .ant-btn-primary'))
    await waitFor(() => assert.equal(document.activeElement === cancel, true))
    fireEvent.click(cancel)
    assert.equal(onDismissed.mock.callCount(), 1)
    assert.equal(deleteTag.mock.callCount(), 0)
    fireEvent.click(confirm)
    await waitFor(() => assert.equal(deleteTag.mock.callCount(), 1))
    assert.deepEqual(deleteTag.mock.calls[0].arguments, [repository, 'v1'])
  })

  it('取消提交筛选后的更改只关闭一次', t => {
    const onDismissed = t.mock.fn()
    const onCommitAnyway = t.mock.fn()
    const ui = renderDialog(
      <ConfirmCommitFilteredChanges
        onDismissed={onDismissed}
        onCommitAnyway={onCommitAnyway}
        showFilesToBeCommitted={t.mock.fn()}
        setConfirmCommitFilteredChanges={t.mock.fn()}
      />
    )
    fireEvent.click(ui.getByRole('button', { name: '取消' }))
    assert.equal(onDismissed.mock.callCount(), 1)
    assert.equal(onCommitAnyway.mock.callCount(), 0)
  })

  it('勾选不再提示后，只有确认提交才会保存选择', async t => {
    const onCommitAnyway = t.mock.fn()
    const setConfirmCommitFilteredChanges = t.mock.fn()
    const ui = renderDialog(
      <ConfirmCommitFilteredChanges
        onDismissed={t.mock.fn()}
        onCommitAnyway={onCommitAnyway}
        showFilesToBeCommitted={t.mock.fn()}
        setConfirmCommitFilteredChanges={setConfirmCommitFilteredChanges}
      />
    )
    const checkbox = ui.getByRole('checkbox', { name: '不再显示此提示' })
    fireEvent.click(checkbox)
    assert.ok(checkbox.matches(':checked'))
    assert.equal(setConfirmCommitFilteredChanges.mock.callCount(), 0)
    assert.equal(onCommitAnyway.mock.callCount(), 0)

    fireEvent.click(ui.getByRole('button', { name: '仍然提交' }))
    await waitFor(() => assert.equal(onCommitAnyway.mock.callCount(), 1))
    assert.equal(setConfirmCommitFilteredChanges.mock.callCount(), 1)
    assert.deepEqual(setConfirmCommitFilteredChanges.mock.calls[0].arguments, [
      false,
    ])
  })

  it('不推送直接创建的次要按钮只触发创建，不触发推送或重复关闭', t => {
    const repository = new Repository('/repo', 1, null, false)
    const branch = new Branch(
      'ui',
      'origin/ui',
      { sha: 'abc' },
      BranchType.Local,
      'refs/heads/ui'
    )
    const push = t.mock.fn(async () => {})
    const onConfirm = t.mock.fn()
    const onDismissed = t.mock.fn()
    const ui = renderDialog(
      <PushBranchCommits
        repository={repository}
        branch={branch}
        dispatcher={createMockDispatcher({ push })}
        unPushedCommits={1}
        onConfirm={onConfirm}
        onDismissed={onDismissed}
      />
    )
    const skip = ui.getByRole('button', { name: '不推送，直接创建' })
    assert.ok(skip.matches('.dialog-footer .ant-btn-default'))
    fireEvent.click(skip)
    assert.equal(push.mock.callCount(), 0)
    assert.equal(onConfirm.mock.callCount(), 1)
    assert.deepEqual(onConfirm.mock.calls[0].arguments, [repository, branch])
    assert.equal(onDismissed.mock.callCount(), 1)
  })

  it('拉取请求评论的页脚区分打开链接、关闭和切换分支', async t => {
    const repo = gitHubRepoFixture({ owner: 'owner', name: 'repo' })
    const repository = new Repository('/repo', 1, repo, false)
    const ref = new PullRequestRef('main', '123', repo)
    const pr = new PullRequest(new Date(), '示例', 1, ref, ref, 'owner', false, '')
    const url = 'https://github.com/owner/repo/pull/1#issuecomment-1'
    const checkoutPullRequest = t.mock.fn(async () => {})
    const onDismissed = t.mock.fn()
    const onSubmit = t.mock.fn()
    const ui = renderDialog(
      <PullRequestComment
        dispatcher={createMockDispatcher({
          selectRepository: async () => repository,
          checkoutPullRequest,
          incrementMetric: t.mock.fn(),
        })}
        repository={repository}
        pullRequest={pr}
        comment={{
          id: 1,
          user: {
            id: 1,
            login: 'owner',
            type: 'User',
            html_url: 'https://github.com/owner',
            avatar_url: 'https://avatars.githubusercontent.com/u/1',
          },
          html_url: url,
          body: '',
          created_at: new Date().toISOString(),
        }}
        accounts={[]}
        underlineLinks={false}
        shouldCheckoutBranch={true}
        shouldChangeRepository={false}
        onSubmit={onSubmit}
        onDismissed={onDismissed}
      />
    )
    const footer = ui.baseElement.querySelector<HTMLElement>('.dialog-footer')
    assert.ok(footer)
    const actions = within(footer)
    const link = actions.getByRole('link', { name: '在浏览器中打开' })
    assert.equal(link.getAttribute('href'), url)
    assert.ok(link.matches('.ant-btn-link'))
    const close = actions.getByRole('button', { name: '关闭' })
    const checkout = actions.getByRole('button', { name: '切换到拉取请求' })
    assert.ok(close.matches('.ant-btn-default'))
    assert.ok(checkout.matches('.ant-btn-primary'))
    fireEvent.click(close)
    assert.equal(onDismissed.mock.callCount(), 1)
    assert.equal(checkoutPullRequest.mock.callCount(), 0)
    fireEvent.click(checkout)
    await waitFor(() => assert.equal(onDismissed.mock.callCount(), 2))
    assert.equal(onSubmit.mock.callCount(), 0)
    assert.equal(checkoutPullRequest.mock.callCount(), 1)
    assert.deepEqual(checkoutPullRequest.mock.calls[0].arguments, [repository, pr])
  })

  it('本地重置提示远程分支不变，默认聚焦取消，确认后才执行', async t => {
    const author = new CommitIdentity('Test', 'test@example.org', new Date())
    const commit = new Commit(
      'abcdef123',
      'abcdef1',
      '初始提交',
      '',
      author,
      author,
      [],
      [],
      []
    )
    const repository = new Repository('/repo', 1, null, false)
    const resetToCommit = t.mock.fn(async () => {})
    const onDismissed = t.mock.fn()
    const ui = renderDialog(
      <WarningBeforeReset
        repository={repository}
        commit={commit}
        dispatcher={{ resetToCommit }}
        onDismissed={onDismissed}
      />
    )
    assert.ok(ui.getByText(commit.shortSha))
    assert.ok(ui.getByText(/远程分支保持不变/))
    const cancel = ui.getByRole('button', { name: '取消' })
    await waitFor(() => assert.equal(document.activeElement === cancel, true))
    fireEvent.click(cancel)
    assert.equal(resetToCommit.mock.callCount(), 0)
    assert.equal(onDismissed.mock.callCount(), 1)
    fireEvent.click(ui.getByRole('button', { name: '重置本地分支' }))
    await waitFor(() => assert.equal(onDismissed.mock.callCount(), 2))
    assert.deepEqual(resetToCommit.mock.calls.map(c => c.arguments), [
      [repository, commit, false],
    ])
  })

  it('SSH 主机确认显示地址和指纹，取消只回调一次', t => {
    const onSubmit = t.mock.fn()
    const onDismissed = t.mock.fn()
    const ui = renderDialog(
      <AddSSHHost
        host="git.example.com"
        ip="192.0.2.1"
        keyType="ED25519"
        fingerprint="SHA256:example"
        onSubmit={onSubmit}
        onDismissed={onDismissed}
      />
    )
    assert.ok(
      ui.getByText('无法验证主机“git.example.com”（192.0.2.1）的身份。')
    )
    assert.ok(ui.getByText('ED25519 密钥指纹为 SHA256:example。'))
    assert.ok(ui.getByRole('button', { name: '继续连接' }))
    fireEvent.click(ui.getByRole('button', { name: '取消' }))
    assert.deepEqual(
      onSubmit.mock.calls.map(c => c.arguments),
      [[false]]
    )
    assert.equal(onDismissed.mock.callCount(), 1)
  })

  it('SSH 密钥口令保留路径，默认隐藏输入且不勾选记住口令', t => {
    const ui = renderDialog(
      <SSHKeyPassphrase
        keyPath="/home/test/.ssh/示例"
        onSubmit={t.mock.fn()}
        onDismissed={t.mock.fn()}
      />
    )
    const input = ui.getByLabelText('请输入密钥“/home/test/.ssh/示例”的口令')
    assert.equal(input.getAttribute('type'), 'password')
    assert.equal(
      (ui.getByLabelText('记住口令') as HTMLInputElement).checked,
      false
    )
  })

  it('Git LFS 批量初始化显示仓库数量，确认时传回完整的仓库列表', async t => {
    const repositories = Array.from(
      { length: 11 },
      (_, id) => new Repository('/repo-' + id, id, null, false)
    )
    const onInitialize = t.mock.fn()
    const ui = renderDialog(
      <InitializeLFS
        repositories={repositories}
        onInitialize={onInitialize}
        onDismissed={t.mock.fn()}
      />
    )
    assert.ok(ui.getByText(/这 11 个仓库使用/))
    assert.ok(ui.getByRole('link', { name: 'Git LFS' }))
    assert.equal(ui.queryByRole('list'), null)
    fireEvent.click(ui.getByRole('button', { name: '初始化 Git LFS' }))
    await waitFor(() => assert.equal(onInitialize.mock.callCount(), 1))
    assert.equal(onInitialize.mock.calls[0].arguments[0], repositories)
  })

  it('钩子失败后默认聚焦中止操作，只有明确选择继续时才忽略错误', async t => {
    t.mock.module('../../src/ui/terminal.tsx', {
      namedExports: { Terminal: () => null },
    })
    const { HookFailed } = await import('../../src/ui/hook-failed/hook-failed')
    const resolve = t.mock.fn()
    const ui = renderDialog(
      <HookFailed
        hookName="pre-push"
        terminalOutput=""
        resolve={resolve}
        onDismissed={t.mock.fn()}
      />
    )
    assert.ok(ui.getByText('pre-push 钩子执行失败'))
    const abort = ui.getByRole('button', { name: '中止操作' })
    await waitFor(() => assert.equal(document.activeElement === abort, true))
    fireEvent.click(abort)
    assert.deepEqual(
      resolve.mock.calls.map(c => c.arguments),
      [['abort']]
    )
    fireEvent.click(ui.getByRole('button', { name: '忽略并继续' }))
    assert.deepEqual(resolve.mock.calls[1].arguments, ['ignore'])
  })
})

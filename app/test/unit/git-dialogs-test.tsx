import assert from 'node:assert/strict'
import { beforeEach, describe, it, type TestContext } from 'node:test'
import '../helpers/ui/setup'
import { fireEvent, render, waitFor, within } from '@testing-library/react'
import { ConfigProvider } from 'antd'
import type { ReactElement } from 'react'
import { gitHubRepoFixture } from '../helpers/github-repo-builder'
import { createMockDispatcher } from '../helpers/mock-dispatcher'
import { Branch, BranchType } from '../../src/models/branch'
import { Commit } from '../../src/models/commit'
import { CommitIdentity } from '../../src/models/commit-identity'
import { PullRequest, PullRequestRef } from '../../src/models/pull-request'
import { Repository } from '../../src/models/repository'
import { desktopConfigProviderProps } from '../../src/ui/lib/antd-theme'
import { DialogStackContext } from '../../src/ui/window/modal-host'
import { PushBranchCommits } from '../../src/ui/branches/push-branch-commits'
import { ConfirmCommitFilteredChanges } from '../../src/ui/changes/confirm-commit-filtered-changes-dialog'
import { DeleteTag } from '../../src/ui/delete-tag/delete-tag-dialog'
import { InitializeLFS } from '../../src/ui/lfs/initialize-lfs'
import { PullRequestComment } from '../../src/ui/notifications/pull-request-comment'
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

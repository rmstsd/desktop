import assert from 'node:assert/strict'
import { beforeEach, describe, it, mock, type TestContext } from 'node:test'
import '../helpers/ui/setup'
import { fireEvent, render, waitFor } from '@testing-library/react'
import { ipcRenderer } from 'electron'
import { TestStatsStore } from '../helpers/test-stats-store'
import {
  HistoryTabMode,
  RepositorySectionTab,
  type HistoryScope,
} from '../../src/lib/app-state'
import { RepositoryStateCache } from '../../src/lib/stores/repository-state-cache'
import { Branch, BranchType } from '../../src/models/branch'
import { Repository } from '../../src/models/repository'
import { TipState } from '../../src/models/tip'
import { PopupType } from '../../src/models/popup'
import { ContextMenuHost } from '../../src/ui/lib/context-menu-host'
import { BranchSidebar } from '../../src/ui/branches/branch-sidebar'
import type { Dispatcher } from '../../src/ui/dispatcher'

function branch(name: string, type = BranchType.Local) {
  const prefix = type === BranchType.Local ? 'refs/heads/' : 'refs/remotes/'
  return new Branch(name, null, { sha: 'abc' }, type, prefix + name)
}

const current = branch('main')
const local = branch('feature/ui/login')
const remote = branch('origin/feature/ui/login', BranchType.Remote)
const repository = new Repository('/tree', 1, null, false)

function setup(
  isCommitting = false,
  checkoutBranches = [current, local, remote],
  extraBranches: Branch[] = []
) {
  const cache = new RepositoryStateCache(new TestStatsStore())
  cache.updateBranchesState(repository, () => ({
    tip: { kind: TipState.Valid, branch: current },
    defaultBranch: current,
    allBranches: checkoutBranches,
    historyBranches: [
      local,
      branch('feature/api/login'),
      branch('origin/preview-489'),
      remote,
      branch('github-desktop-fork/hidden', BranchType.Remote),
      ...extraBranches,
    ],
  }))
  const showBranchHistory = mock.fn<Dispatcher['showBranchHistory']>()
  const checkoutBranch = mock.fn<Dispatcher['checkoutBranch']>()
  const showBranchComparison = mock.fn<Dispatcher['showBranchComparison']>()
  const startMergeBranchOperation =
    mock.fn<Dispatcher['startMergeBranchOperation']>()
  const showRebaseDialog = mock.fn<Dispatcher['showRebaseDialog']>()
  const showPopup = mock.fn<Dispatcher['showPopup']>()
  const getRemote = mock.fn(async (_repository: Repository, name: string) => ({
    name,
    url: 'https://example.org/team/project.git',
  }))
  const fetchRemote = mock.fn<Dispatcher['fetchRemote']>()
  const applyRemoteChange = mock.fn<Dispatcher['applyRemoteChange']>()
  const dispatcher = {
    getRemote,
    fetchRemote,
    applyRemoteChange,
    showBranchHistory,
    checkoutBranch,
    showBranchComparison,
    startMergeBranchOperation,
    showRebaseDialog,
    showPopup,
  } as unknown as Dispatcher
  const state = cache.get(repository)
  const sidebar = (scope?: HistoryScope) => (
    <BranchSidebar
      repository={repository}
      repositoryState={{
        ...state,
        isCommitting,
        selectedSection: scope
          ? RepositorySectionTab.History
          : RepositorySectionTab.Changes,
        compareState: {
          ...state.compareState,
          formState: { kind: HistoryTabMode.History, scope },
        },
      }}
      dispatcher={dispatcher}
      width={{ min: 146, value: 226, max: 440 }}
    />
  )
  const ui = render(sidebar())
  const input = ui.getByPlaceholderText('筛选分支')
  const filter = (value: string) =>
    fireEvent.change(input, { target: { value } })
  const folders = (name: string) =>
    ui.getAllByText(name).map(el => el.closest('button')!)
  return {
    ui,
    getRemote,
    fetchRemote,
    applyRemoteChange,
    viewHistory: (scope: HistoryScope) => ui.rerender(sidebar(scope)),
    filter,
    input,
    folders,
    showBranchHistory,
    checkoutBranch,
    showBranchComparison,
    startMergeBranchOperation,
    showRebaseDialog,
    showPopup,
  }
}

describe('branch sidebar tree', () => {
  beforeEach((t: TestContext) => {
    const getStyle = window.getComputedStyle.bind(window)
    t.mock.method(globalThis, 'getComputedStyle', (element: Element) =>
      getStyle(element)
    )
    t.mock.getter(HTMLElement.prototype, 'offsetWidth', () => 226)
    t.mock.getter(HTMLElement.prototype, 'offsetHeight', () => 600)
  })

  it('仅远程根目录显示远程菜单，获取和复制针对所选远程', async t => {
    render(<ContextMenuHost />)
    const { ui, folders, fetchRemote } = setup(false, undefined, [
      branch('team/main', BranchType.Remote),
    ])
    const copied: string[] = []
    t.mock.method(
      ipcRenderer,
      'invoke',
      async (channel: string, value: string) => {
        if (channel === 'write-clipboard-text') copied.push(value)
        return null
      }
    )
    fireEvent.contextMenu(folders('origin')[0])
    fireEvent.contextMenu(folders('feature')[1])
    assert.equal(ui.queryByText('复制远程 URL'), null)
    const run = (label: string) => {
      fireEvent.contextMenu(folders('team')[0])
      fireEvent.click(ui.getByText(label))
    }
    run('获取 team')
    const url = 'https://example.org/team/project.git'
    await waitFor(() => assert.equal(fetchRemote.mock.callCount(), 1))
    assert.deepEqual(fetchRemote.mock.calls[0].arguments, [
      repository,
      { name: 'team', url },
    ])
    run('复制名称')
    run('复制远程 URL')
    await waitFor(() => assert.deepEqual(copied, ['team', url]))
  })

  it('仓库忙碌时只允许复制远程信息', () => {
    render(<ContextMenuHost />)
    const { ui, folders } = setup(true)
    fireEvent.contextMenu(folders('origin')[1])
    assert.deepEqual(
      ui
        .getAllByRole('menuitem')
        .filter(item => !item.matches(':disabled'))
        .map(item => item.textContent),
      ['复制名称', '复制远程 URL']
    )
    fireEvent.keyDown(document, { key: 'Escape' })
  })

  it('编辑远程名称和地址，取消关联需单独确认', async t => {
    // Ant Design 表单在 Node 中使用的消息端口需在用例结束后关闭。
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
    render(<ContextMenuHost />)
    const { ui, folders, applyRemoteChange } = setup()
    const open = (label: string) => {
      fireEvent.contextMenu(folders('origin')[1])
      fireEvent.click(ui.getByText(label))
    }
    open("编辑 'origin'")
    fireEvent.change(await ui.findByLabelText('远程名称'), {
      target: { value: 'team' },
    })
    const url = 'ssh://example.org/group/new.git'
    fireEvent.change(ui.getByLabelText('远程 URL'), { target: { value: url } })
    fireEvent.click(ui.getByRole('button', { name: /保\s*存/ }))
    await waitFor(() => assert.equal(applyRemoteChange.mock.callCount(), 1))
    assert.deepEqual(applyRemoteChange.mock.calls[0].arguments[2], {
      kind: 'edit',
      name: 'team',
      url,
    })
    open("取消关联 'origin'")
    const confirm = await ui.findByRole('button', { name: '取消关联' })
    assert.equal(applyRemoteChange.mock.callCount(), 1)
    fireEvent.click(confirm)
    await waitFor(() => assert.equal(applyRemoteChange.mock.callCount(), 2))
    assert.deepEqual(applyRemoteChange.mock.calls[1].arguments[2], {
      kind: 'remove',
    })
  })

  it('批量创建仅包含所选远程下不存在的本地分支，并保留路径', async () => {
    render(<ContextMenuHost />)
    const { ui, folders, applyRemoteChange } = setup(false, undefined, [
      branch('origin/main', BranchType.Remote),
      branch('origin/feature/a', BranchType.Remote),
      branch('origin/second', BranchType.Remote),
      branch('team/other', BranchType.Remote),
    ])
    fireEvent.contextMenu(folders('origin')[1])
    fireEvent.click(ui.getByText('批量创建本地分支'))
    fireEvent.click(await ui.findByRole('checkbox', { name: 'second' }))
    fireEvent.click(ui.getByRole('button', { name: '创建 1 个分支' }))
    await waitFor(() => assert.equal(applyRemoteChange.mock.callCount(), 1))
    assert.deepEqual(applyRemoteChange.mock.calls[0].arguments[2], {
      kind: 'track',
      branches: ['feature/a'],
    })
  })

  it('groups each location by path and keeps identical folder names independent', () => {
    const { ui, folders, showBranchHistory, checkoutBranch } = setup()
    assert.equal(ui.container.querySelectorAll('.monaco-list').length, 1)
    const labels = ui.container.querySelectorAll(
      '.branch-sidebar-group-heading, .branch-tree-directory .folder-name, .branch-name'
    )
    assert.deepEqual(
      Array.from(labels, el => el.textContent),
      [
        '本地分支',
        'feature',
        'api',
        'login',
        'ui',
        'login',
        'origin',
        'preview-489',
        'main',
        '远程分支',
        'origin',
        'feature',
        'ui',
        'login',
      ]
    )
    assert.ok(ui.getByTitle('main').closest('.branch-entry.current'))
    assert.equal(
      folders('feature')[0].querySelector('.folder-count')?.textContent,
      '2'
    )
    fireEvent.click(folders('origin')[0])
    assert.equal(ui.queryByTitle('origin/preview-489'), null)
    assert.ok(ui.getByTitle(remote.name))
    fireEvent.keyDown(folders('origin')[1], { key: 'ArrowLeft' })
    assert.equal(ui.queryByTitle(remote.name), null)
    fireEvent.keyDown(folders('origin')[1], { key: 'ArrowRight' })
    assert.ok(ui.getByTitle(remote.name))
    assert.equal(ui.queryByTitle('origin/preview-489'), null)
    assert.equal(showBranchHistory.mock.callCount(), 0)
    assert.equal(checkoutBranch.mock.callCount(), 0)
  })

  it('marks the checkout independently of the branch selected for history', () => {
    const { ui, viewHistory } = setup()
    const row = (branch: Branch) =>
      ui.getByTitle(branch.name).closest<HTMLElement>('.branch-entry')!
    const marker = () => ui.getByTitle('当前检出的分支')
    assert.ok(row(current).contains(marker()))
    assert.equal(ui.container.querySelector('.branch-entry.viewing'), null)
    viewHistory({ ref: remote.ref })
    assert.ok(row(current).contains(marker()))
    assert.deepEqual(
      [...ui.container.querySelectorAll('.branch-entry.viewing')],
      [row(remote)]
    )
    viewHistory('current')
    assert.ok(row(current).contains(marker()))
    assert.deepEqual(
      [...ui.container.querySelectorAll('.branch-entry.viewing')],
      [row(current)]
    )
    viewHistory('all')
    assert.ok(row(current).contains(marker()))
    assert.equal(ui.container.querySelector('.branch-entry.viewing'), null)
  })

  it('only shows a check on the current branch and disclosure arrows on folders', () => {
    const { ui, folders } = setup()
    assert.equal(ui.container.querySelectorAll('.branch-entry svg').length, 1)
    assert.ok(ui.container.querySelector('.branch-entry.current svg'))
    assert.equal(
      ui.container.querySelector('.branch-tree-directory .folder-icon'),
      null
    )
    for (const group of folders('origin')) {
      assert.equal(group.querySelectorAll('svg').length, 1)
    }
  })

  it('reserves the trailing number and highlights matches within it', () => {
    const { ui, filter } = setup()
    filter('preview-48')
    const name = ui.getByTitle('origin/preview-489')
    assert.equal(name.textContent, 'preview-489')
    assert.equal(name.querySelector('.branch-name-number')?.textContent, '489')
    assert.equal(
      name.querySelector('.branch-name-number mark')?.textContent,
      '48'
    )
  })

  it('matches full paths, reveals folded results and restores the unfiltered tree', () => {
    const { ui, folders, filter, input, showBranchHistory } = setup()
    fireEvent.click(folders('origin')[1])
    filter('origin/feature/ui/log')
    assert.equal(ui.queryByText('本地分支'), null)
    assert.deepEqual(
      Array.from(
        ui.container.querySelectorAll('.folder-name mark'),
        el => el.textContent
      ),
      ['origin', 'feature', 'ui']
    )
    assert.equal(
      ui.getByTitle(remote.name).querySelector('mark')?.textContent,
      'log'
    )
    fireEvent.keyDown(input, { key: 'Enter' })
    assert.deepEqual(showBranchHistory.mock.calls[0].arguments, [
      repository,
      { ref: remote.ref },
    ])
    fireEvent.click(folders('feature')[0])
    assert.equal(ui.queryByTitle(remote.name), null)
    filter('origin/feature/ui/login')
    assert.ok(ui.getByTitle(remote.name))
    filter('')
    assert.equal(ui.queryByTitle(remote.name), null)
    assert.ok(ui.getByTitle(local.name))
    filter('no-such-branch')
    assert.ok(ui.getByText('未找到匹配的分支'))
  })

  it('copies the full branch path and omits the remote name only for remote branches', async t => {
    render(<ContextMenuHost />)
    const copied: string[] = []
    t.mock.method(
      ipcRenderer,
      'invoke',
      async (channel: string, value: unknown) => {
        if (channel === 'write-clipboard-text' && typeof value === 'string') {
          copied.push(value)
        }
        return null
      }
    )
    const { ui, filter } = setup()
    const copyBranchName = (name: string) => {
      const leaf = ui.getByTitle(name)
      assert.equal(leaf.textContent, name.split('/').at(-1))
      fireEvent.contextMenu(leaf)
      fireEvent.click(ui.getByText('复制分支名称'))
    }
    filter('login')
    copyBranchName(local.name)
    copyBranchName(remote.name)
    filter('preview-489')
    copyBranchName('origin/preview-489')
    await waitFor(() =>
      assert.deepEqual(copied, [
        'feature/ui/login',
        'feature/ui/login',
        'origin/preview-489',
      ])
    )
  })

  it('offers branch operations directly in the context menu with clear source and destination', () => {
    render(<ContextMenuHost />)
    const {
      ui,
      startMergeBranchOperation,
      showRebaseDialog,
      showBranchComparison,
    } = setup()
    const openBranchActions = (name: string) => {
      fireEvent.contextMenu(ui.getByTitle(name))
      assert.equal(ui.queryByText('分支操作'), null)
    }

    openBranchActions(local.name)
    fireEvent.click(ui.getByText('与当前分支比较'))
    assert.deepEqual(showBranchComparison.mock.calls[0].arguments, [
      repository,
      local,
    ])

    openBranchActions(local.name)
    fireEvent.click(ui.getByText('将此分支合并到当前分支'))
    assert.deepEqual(startMergeBranchOperation.mock.calls[0].arguments, [
      repository,
      false,
      local,
    ])

    openBranchActions(local.name)
    fireEvent.click(ui.getByText('将此分支压缩合并到当前分支'))
    assert.deepEqual(startMergeBranchOperation.mock.calls[1].arguments, [
      repository,
      true,
      local,
    ])

    openBranchActions(local.name)
    fireEvent.click(ui.getByText('将当前分支变基到此分支'))
    assert.deepEqual(showRebaseDialog.mock.calls[0].arguments, [
      repository,
      local,
    ])

    openBranchActions(current.name)
    fireEvent.click(ui.getByText('合并其他分支…'))
    assert.deepEqual(startMergeBranchOperation.mock.calls[2].arguments, [
      repository,
      false,
      undefined,
    ])

    openBranchActions(current.name)
    fireEvent.click(ui.getByText('压缩合并其他分支…'))
    assert.deepEqual(startMergeBranchOperation.mock.calls[3].arguments, [
      repository,
      true,
      undefined,
    ])

    openBranchActions(current.name)
    fireEvent.click(ui.getByText('将当前分支变基到其他分支…'))
    assert.deepEqual(showRebaseDialog.mock.calls[1].arguments, [
      repository,
      undefined,
    ])
  })

  it('previews history on the first click and checks out once on double-click', () => {
    const { ui, showBranchHistory, checkoutBranch } = setup()
    assert.equal(ui.container.querySelector('.branch-entry button'), null)
    const name = ui.getByTitle(local.name)
    fireEvent.click(name, { detail: 1 })
    assert.deepEqual(showBranchHistory.mock.calls[0].arguments, [
      repository,
      { ref: local.ref },
    ])
    assert.equal(checkoutBranch.mock.callCount(), 0)
    fireEvent.click(name, { detail: 2 })
    fireEvent.doubleClick(name)
    assert.equal(showBranchHistory.mock.callCount(), 1)
    assert.equal(checkoutBranch.mock.callCount(), 1)
    assert.deepEqual(checkoutBranch.mock.calls[0].arguments, [
      repository,
      local,
    ])
  })

  it('checks out the correct remote from a filtered row and ignores repeat requests', () => {
    const { ui, filter, checkoutBranch } = setup()
    filter('origin/feature/ui/log')
    const row = ui.getByTitle(remote.name).closest('.branch-entry')!
    fireEvent.doubleClick(row)
    fireEvent.doubleClick(row)
    assert.equal(checkoutBranch.mock.callCount(), 1)
    assert.deepEqual(checkoutBranch.mock.calls[0].arguments, [
      repository,
      remote,
    ])
  })

  it('ignores folders, the current branch, unavailable refs and secondary clicks', () => {
    const { ui, folders, checkoutBranch } = setup()
    fireEvent.doubleClick(folders('feature')[0])
    fireEvent.doubleClick(ui.getByTitle(current.name))
    fireEvent.doubleClick(ui.getByTitle('feature/api/login'))
    fireEvent.doubleClick(ui.getByTitle(local.name), { button: 2 })
    assert.equal(checkoutBranch.mock.callCount(), 0)
  })

  it('keeps history available while checkout is locked', () => {
    const { ui, showBranchHistory, checkoutBranch } = setup(true)
    const name = ui.getByTitle(local.name)
    fireEvent.click(name)
    fireEvent.doubleClick(name)
    assert.equal(showBranchHistory.mock.callCount(), 1)
    assert.equal(checkoutBranch.mock.callCount(), 0)
  })

  it('switches to the unique local tracker but keeps remote actions on the remote', () => {
    render(<ContextMenuHost />)
    const tracker = new Branch(
      'work',
      remote.name,
      local.tip,
      BranchType.Local,
      'refs/heads/work'
    )
    const { ui, checkoutBranch, showBranchHistory, showPopup } = setup(false, [
      current,
      tracker,
    ])
    const name = ui.getByTitle(remote.name)
    fireEvent.click(name)
    assert.deepEqual(showBranchHistory.mock.calls[0].arguments, [
      repository,
      { ref: remote.ref },
    ])
    fireEvent.contextMenu(name)
    assert.ok(ui.getByText('切换到本地分支「work」'))
    assert.equal(ui.queryByText('重命名'), null)
    fireEvent.click(ui.getByText('删除远程分支'))
    assert.deepEqual(showPopup.mock.calls[0].arguments, [
      { type: PopupType.DeleteRemoteBranch, repository, branch: remote },
    ])
    fireEvent.doubleClick(name)
    assert.deepEqual(checkoutBranch.mock.calls[0].arguments, [
      repository,
      tracker,
    ])
  })

  it('does not guess between multiple local trackers or offer to delete the current default', () => {
    render(<ContextMenuHost />)
    const trackers = ['one', 'two'].map(
      name =>
        new Branch(
          name,
          remote.name,
          local.tip,
          BranchType.Local,
          `refs/heads/${name}`
        )
    )
    const { ui, checkoutBranch } = setup(false, [current, ...trackers])
    fireEvent.doubleClick(ui.getByTitle(remote.name))
    assert.equal(checkoutBranch.mock.callCount(), 0)
    fireEvent.contextMenu(ui.getByTitle(current.name))
    assert.ok(ui.getByText('复制分支名称'))
    assert.equal(ui.queryByText('删除本地分支'), null)
    assert.equal(ui.queryByText('在新工作树中检出'), null)
  })
})

import assert from 'node:assert'
import { before, describe, it, TestContext } from 'node:test'
import * as React from 'react'
import { ipcRenderer } from 'electron'
import { join } from 'path'
import {
  HistoryTabMode,
  RepositorySectionTab,
} from '../../../src/lib/app-state'
import { Branch, BranchType } from '../../../src/models/branch'
import { ErrorWithMetadata } from '../../../src/lib/error-with-metadata'
import { acquireAssistedCommitGitLease } from '../../../src/lib/git/repository-operation'
import { ISerializableMenuItem } from '../../../src/lib/menu-item'
import { AheadBehindStore } from '../../../src/lib/stores/ahead-behind-store'
import { AssistedCommitRunState } from '../../../src/models/assisted-commit-run'
import { Commit } from '../../../src/models/commit'
import { CommitIdentity } from '../../../src/models/commit-identity'
import { ImageDiffType } from '../../../src/models/diff'
import { DragType } from '../../../src/models/drag-drop'
import {
  MultiCommitOperationDetail,
  MultiCommitOperationKind,
} from '../../../src/models/multi-commit-operation'
import { TutorialStep } from '../../../src/models/tutorial-step'
import { RepositoryView } from '../../../src/ui/repository'
import { createAssistedCommitRunHarness } from '../../helpers/assisted-commit-run'
import { setupEmptyRepository } from '../../helpers/repositories'
import { captureClipboardWrites } from '../../helpers/ui/electron'
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '../../helpers/ui/render'

before(() => {
  // Menu updates can run on the animation frame after a test unmounts.
  ipcRenderer.send = () => {}
})

const identity = new CommitIdentity(
  'History Fixture',
  'history@example.com',
  new Date(2026, 0, 2, 15, 4, 37)
)
const title = '修复历史记录 ' + 'a'.repeat(80)
const body = '第一行\n第二行\n\nCo-authored-by: Test <test@example.com>'
const commits = [
  new Commit(
    '0123456789abcdef0123456789abcdef01234567',
    '0123456',
    title,
    body + '\n',
    identity,
    identity,
    [],
    [{ token: 'Co-authored-by', value: 'Test <test@example.com>' }],
    []
  ),
  new Commit('older', 'older', '仅标题', '', identity, identity, [], [], []),
]

function commitRows() {
  return within(screen.getByRole('listbox', { name: '提交记录' })).getAllByRole(
    'option'
  )
}

async function renderHistory(t: TestContext, menuLabel?: string) {
  const repository = await setupEmptyRepository(t)
  const h = await createAssistedCommitRunHarness(t)
  t.mock.method(h.dispatcher, 'initializeCompare', async () => {})
  t.mock.method(h.dispatcher, 'loadNextCommitBatch', async () => {})
  t.mock.method(h.dispatcher, 'updateCompareForm', () => {})
  const menus = new Array<ReadonlyArray<ISerializableMenuItem>>()
  t.mock.method(
    ipcRenderer,
    'invoke',
    async (channel: string, items: ReadonlyArray<ISerializableMenuItem>) => {
      assert.strictEqual(channel, 'show-contextual-menu')
      menus.push(items)
      if (!menuLabel) {
        return null
      }
      const index = items.findIndex(
        item => item.label === menuLabel && item.enabled !== false
      )
      return index !== -1 ? [index] : null
    }
  )
  h.stores.repositoryStateCache.update(repository, state => ({
    selectedSection: RepositorySectionTab.History,
    compareState: {
      ...state.compareState,
      commitSHAs: commits.map(commit => commit.sha),
    },
    commitLookup: new Map(commits.map(commit => [commit.sha, commit])),
    localCommitSHAs: commits.map(commit => commit.sha),
    commitSelection: {
      ...state.commitSelection,
      shas: commits.map(commit => commit.sha),
    },
  }))
  const ref = React.createRef<RepositoryView>()
  const width = { value: 400, min: 200, max: 600 }
  const aheadBehindStore = new AheadBehindStore()
  const element = () => (
    <RepositoryView
      ref={ref}
      repository={repository}
      state={h.state(repository)}
      dispatcher={h.dispatcher}
      sidebarWidth={width}
      branchSidebarWidth={{ value: 180, min: 146, max: 480 }}
      commitSummaryWidth={width}
      stashedFilesWidth={width}
      issuesStore={h.stores.issuesStore}
      gitHubUserStore={h.stores.gitHubUserStore}
      onViewCommitOnGitHub={() => {}}
      imageDiffType={ImageDiffType.TwoUp}
      hideWhitespaceInChangesDiff={false}
      hideWhitespaceInHistoryDiff={false}
      showSideBySideDiff={false}
      showDiffCheckMarks={false}
      askForConfirmationOnDiscardChanges={false}
      askForConfirmationOnCommitFilteredChanges={false}
      askForConfirmationOnDiscardStash={false}
      askForConfirmationOnCheckoutCommit={false}
      focusCommitMessage={false}
      commitSpellcheckEnabled={false}
      showCommitLengthWarning={false}
      accounts={[]}
      isShowingModal={false}
      isShowingFoldout={false}
      isExternalEditorAvailable={false}
      resolvedExternalEditor={null}
      onOpenInExternalEditor={() => {}}
      appMenu={undefined}
      currentTutorialStep={TutorialStep.NotApplicable}
      onExitTutorial={() => {}}
      aheadBehindStore={aheadBehindStore}
      onCherryPick={() => {}}
      showChangesFilter={false}
      skipCommitHooks={false}
      signOffCommits={false}
      allowEmptyCommit={false}
      onUpdateCommitOptions={() => {}}
    />
  )
  const view = render(element())
  const sidebar = () => {
    const component = ref.current?.['compareSidebarRef'].current
    assert.ok(component)
    return component
  }
  const commitList = () => {
    const component = sidebar()['commitListRef'].current
    assert.ok(component)
    return component
  }
  const list = commitList()['listRef'].current
  assert.ok(list)
  act(() => list.setState({ width: 400, height: 300 }))
  t.after(() => {
    fireEvent.mouseUp(document)
    view.unmount()
  })

  const rerender = () => view.rerender(element())
  const setRun = (assistedCommit: AssistedCommitRunState) => {
    h.stores.repositoryStateCache.updateChangesState(repository, () => ({
      assistedCommit,
    }))
    rerender()
  }
  const assertActionsLocked = (locked: boolean) => {
    const component = commitList()
    const list = component['listRef'].current
    assert.ok(list)
    assert.strictEqual(
      list.props.insertionDragType,
      locked ? undefined : DragType.Commit
    )
    assert.strictEqual(
      view.container.querySelector('.list-item-insertion-overlay') !== null,
      !locked
    )
    const rows = commitRows()
    fireEvent.contextMenu(rows[0])
    const menu = menus.at(-1)
    assert.ok(menu)
    for (const action of [
      '拣选 2 个提交',
      '将 2 个提交压缩为一个',
      '调整 2 个提交的顺序',
    ]) {
      const item: ISerializableMenuItem | undefined = menu.find(
        candidate => candidate.label === action
      )
      assert.ok(item, action)
      assert.strictEqual(item.enabled, !locked, action)
    }
    const draggable = rows[0].querySelector('.draggable')
    assert.ok(draggable)
    fireEvent.mouseDown(draggable, { button: 0 })
    assert.strictEqual(document.onmouseup === null, locked)
    fireEvent.mouseUp(document)
  }
  return {
    ...h,
    repository,
    rerender,
    setRun,
    sidebar,
    commitList,
    assertActionsLocked,
    menus,
  }
}

describe('Copy commit messages', () => {
  it('copies the original message from the details and the menu independently of SHA', async t => {
    const history = await renderHistory(t, '复制提交信息')
    const clipboard = captureClipboardWrites()
    t.after(clipboard.restore)

    const messages = [`${title}\n\n${body}`, '仅标题']
    for (const [index, expected] of messages.entries()) {
      history.stores.repositoryStateCache.updateCommitSelection(
        history.repository,
        () => ({ shas: [commits[index].sha] })
      )
      history.rerender()
      fireEvent.click(screen.getByRole('button', { name: '复制提交信息' }))
      fireEvent.contextMenu(commitRows()[index])
      const labels = history.menus.at(-1)?.map(item => item.label)
      assert.ok(labels)
      for (const label of [
        '重置到此提交',
        '检出此提交',
        '调整提交顺序',
        '还原此提交的更改',
        '从此提交新建分支',
        '新建标签',
        '拣选提交',
        '复制 SHA',
        '在 GitHub 上查看',
      ]) {
        assert.ok(labels.includes(label), label)
      }
      assert.strictEqual(labels.includes('修改提交'), index === 0)
      assert.strictEqual(labels.includes('撤销提交'), index === 0)
      await waitFor(() =>
        assert.deepStrictEqual(clipboard.writes, [expected, expected])
      )
      clipboard.writes.length = 0
    }
  })

  it('copies multiple messages in list order regardless of selection order', async t => {
    const history = await renderHistory(t, '复制提交信息')
    const clipboard = captureClipboardWrites()
    t.after(clipboard.restore)
    history.stores.repositoryStateCache.updateCommitSelection(
      history.repository,
      () => ({ shas: [commits[1].sha, commits[0].sha] })
    )
    history.rerender()
    fireEvent.contextMenu(commitRows()[0])
    await waitFor(() =>
      assert.deepStrictEqual(clipboard.writes, [
        `${title}\n\n${body}\n\n仅标题`,
      ])
    )
  })
})

describe('Branch history navigation', () => {
  it('shows full commit details immediately and updates them on selection', async t => {
    const { repository, stores, rerender } = await renderHistory(t)
    const select = (commit: Commit) => {
      stores.repositoryStateCache.updateCommitSelection(repository, () => ({
        shas: [commit.sha],
      }))
      rerender()
    }

    select(commits[0])
    assert.equal(
      screen.queryByRole('button', { name: /(?:展开|收起)提交详情/ }),
      null
    )
    assert.ok(screen.getByText('History Fixture <history@example.com>'))
    assert.ok(screen.getByText(commits[0].sha))
    assert.ok(screen.getByText(/第一行 第二行/))

    select(commits[1])
    assert.ok(screen.getByText(commits[1].sha))
    assert.equal(screen.queryByText(commits[0].sha), null)
    assert.equal(screen.queryByText(/第一行 第二行/), null)
  })

  it('shows a fixed local timestamp after the author on every row', async t => {
    await renderHistory(t)
    for (const row of commitRows()) {
      const date = row.querySelector('.description > time.commit-date')
      assert.equal(date?.textContent, '2026-01-02 15:04')
      assert.ok(date?.previousElementSibling?.classList.contains('byline'))
    }
  })

  it('selects scopes without checkout and limits history editing to the current branch', async t => {
    const history = await renderHistory(t)
    const { repository, dispatcher, stores } = history
    const remote = new Branch(
      'origin/topic',
      null,
      { sha: commits[0].sha },
      BranchType.Remote,
      'refs/remotes/origin/topic'
    )
    stores.repositoryStateCache.updateBranchesState(repository, () => ({
      historyBranches: [remote],
    }))
    const show = t.mock.method(dispatcher, 'showBranchHistory', async () => {})
    const checkout = t.mock.method(
      dispatcher,
      'checkoutBranch',
      async () => repository
    )
    history.rerender()
    for (const scope of ['all', { ref: remote.ref }, 'current'] as const) {
      const value = typeof scope === 'string' ? scope : scope.ref
      fireEvent.click(screen.getByRole('button', { name: /范围/ }))
      const option = screen
        .getAllByRole('option')
        .find(item => item.dataset.key === value)
      assert.ok(option)
      fireEvent.click(option)
      assert.deepStrictEqual(show.mock.calls.at(-1)?.arguments, [
        repository,
        scope,
      ])
      stores.repositoryStateCache.updateCompareState(repository, () => ({
        formState: { kind: HistoryTabMode.History, scope },
      }))
      history.rerender()
      const props = history.commitList().props
      const current = scope === 'current'
      assert.strictEqual(props.canAmendCommits, current)
      assert.strictEqual(props.canResetToCommits, current)
      assert.strictEqual(props.canUndoCommits, current)
      assert.strictEqual(props.reorderingEnabled, current)
      assert.strictEqual(props.disableSquashing, !current)
      assert.strictEqual(props.onRevertCommit !== undefined, current)
      assert.strictEqual(
        props.branches?.[0],
        scope === 'all' ? remote : undefined
      )
    }
    assert.strictEqual(checkout.mock.callCount(), 0)
  })
})

function errorState(
  retry: 'recovery' | 'refresh' | null,
  settling: boolean = false
): AssistedCommitRunState {
  return {
    kind: 'error',
    runId: 'history-run',
    error: new ErrorWithMetadata(new Error('Assisted run failed'), {}),
    retry,
    selectionNeedsReview: false,
    settling,
  }
}

const lockedRuns: ReadonlyArray<AssistedCommitRunState> = [
  { kind: 'awaiting-consent', runId: 'history-run', cancelRequested: false },
  { kind: 'preparing', runId: 'history-run', cancelRequested: false },
  { kind: 'capturing', runId: 'history-run', cancelRequested: false },
  { kind: 'analyzing', runId: 'history-run', cancelRequested: false },
  {
    kind: 'summarizing-selection',
    runId: 'history-run',
    cancelRequested: false,
  },
  { kind: 'validating', runId: 'history-run', cancelRequested: false },
  {
    kind: 'committing',
    runId: 'history-run',
    index: 0,
    total: 2,
    title: 'Selected changes',
    cancelRequested: false,
  },
  { kind: 'rolling-back', runId: 'history-run' },
  { kind: 'refreshing', runId: 'history-run' },
  { kind: 'closing', runId: 'history-run' },
  { kind: 'finishing', runId: 'history-run', cancelRequested: false },
  errorState('recovery'),
  errorState('refresh'),
  errorState(null, true),
]

describe('assisted history action locks', () => {
  for (const state of lockedRuns) {
    const label =
      state.kind === 'error'
        ? `error/${state.retry}/settling=${state.settling}`
        : state.kind
    it(`locks actions without reporting a multicommit operation during ${label}`, async t => {
      const history = await renderHistory(t)
      history.setRun(state)
      history.assertActionsLocked(true)
      assert.strictEqual(
        history.sidebar().props.isMultiCommitOperationInProgress,
        false
      )
      assert.strictEqual(
        history.commitList().props.isMultiCommitOperationInProgress,
        false
      )
      assert.strictEqual(
        history.commitList().props.isAssistedCommitRepositoryLocked,
        true
      )
    })
  }

  it('updates rendered actions when a run starts and fully settles', async t => {
    const history = await renderHistory(t)
    history.assertActionsLocked(false)
    history.setRun({
      kind: 'analyzing',
      runId: 'history-run',
      cancelRequested: false,
    })
    history.assertActionsLocked(true)
    history.setRun(errorState(null))
    history.assertActionsLocked(false)
    history.setRun({ kind: 'idle' })
    history.assertActionsLocked(false)
    assert.strictEqual(
      history.sidebar().props.isMultiCommitOperationInProgress,
      false
    )
  })

  it('retains shared-resource locks independently of local run and multicommit state', async t => {
    const history = await renderHistory(t)
    const source = await setupEmptyRepository(t)
    const lease = await acquireAssistedCommitGitLease(source.path, [
      source.path,
      join(history.repository.path, '.git'),
    ])
    t.after(() => lease.release())
    history.rerender()
    history.assertActionsLocked(true)
    assert.strictEqual(
      history.state(history.repository).changesState.assistedCommit.kind,
      'idle'
    )
    assert.strictEqual(
      history.sidebar().props.isMultiCommitOperationInProgress,
      false
    )
    assert.strictEqual(
      history.commitList().props.isAssistedCommitRepositoryLocked,
      true
    )
    lease.release()
    history.rerender()
    history.assertActionsLocked(false)
  })

  const operations: ReadonlyArray<MultiCommitOperationDetail> = [
    {
      kind: MultiCommitOperationKind.Rebase,
      sourceBranch: null,
      commits,
      currentTip: commits[0].sha,
    },
    {
      kind: MultiCommitOperationKind.CherryPick,
      sourceBranch: null,
      commits,
      branchCreated: false,
    },
    {
      kind: MultiCommitOperationKind.Squash,
      commits,
      currentTip: commits[0].sha,
      lastRetainedCommitRef: null,
      targetCommit: commits[0],
      commitContext: { summary: 'Squashed commits', description: null },
    },
    {
      kind: MultiCommitOperationKind.Merge,
      sourceBranch: null,
      isSquash: false,
    },
    {
      kind: MultiCommitOperationKind.Reorder,
      commits,
      currentTip: commits[0].sha,
      lastRetainedCommitRef: null,
      beforeCommit: null,
    },
  ]
  for (const operation of operations) {
    it(`preserves ${operation.kind} multicommit state and action locks`, async t => {
      const history = await renderHistory(t)
      history.dispatcher.initializeMultiCommitOperation(
        history.repository,
        operation,
        null,
        commits,
        commits[0].sha
      )
      history.rerender()
      history.assertActionsLocked(true)
      assert.strictEqual(
        history.sidebar().props.isMultiCommitOperationInProgress,
        true
      )
      assert.strictEqual(
        history.commitList().props.isMultiCommitOperationInProgress,
        true
      )
      assert.notStrictEqual(
        history.commitList().props.isAssistedCommitRepositoryLocked,
        true
      )
    })
  }
})

import assert from 'node:assert/strict'
import { describe, it, type TestContext } from 'node:test'
import '../helpers/ui/setup'
import { fireEvent, render } from '@testing-library/react'
import { Commit } from '../../src/models/commit'
import { CommitIdentity } from '../../src/models/commit-identity'
import { DragType } from '../../src/models/drag-drop'
import { CommitList } from '../../src/ui/history/commit-list'
import { desktopToken } from '../../src/ui/lib/antd-theme'
import { ContextMenuHost } from '../../src/ui/lib/context-menu-host'

const author = new CommitIdentity('Test', 'test@example.org', new Date())
function commit(sha: string, summary: string, parents: string[] = []) {
  return new Commit(sha, sha, summary, '', author, author, parents, [], [])
}

const older = commit('abc', '初始提交')
const head = commit('def', '最新提交', [older.sha])

describe('当前分支与跟踪分支的历史', () => {
  it('远程独有提交和混合多选不启动拖拽，拉取后恢复', t => {
    const elementFromPoint = document.elementFromPoint
    document.elementFromPoint = () => null
    t.after(() => {
      document.elementFromPoint = elementFromPoint
    })
    t.mock.getter(HTMLElement.prototype, 'offsetWidth', () => 420)
    t.mock.getter(HTMLElement.prototype, 'offsetHeight', () => 400)
    const remote = commit('222', '待拉取', [head.sha])
    const commits = [remote, head, older]
    const commitSHAs = commits.map(c => c.sha)
    const commitLookup = new Map(commits.map(c => [c.sha, c]))
    const preview = t.mock.fn()
    const view = (tip: Commit, selection: Commit[]) => (
      <CommitList
        gitHubRepository={null}
        isLocalRepository={false}
        headSHA={tip.sha}
        upstream="origin/main"
        commitSHAs={commitSHAs}
        commitLookup={commitLookup}
        selectedSHAs={selection.map(c => c.sha)}
        localCommitSHAs={[]}
        reorderingEnabled={true}
        isMultiCommitOperationInProgress={false}
        onRenderCommitDragElement={preview}
        accounts={[]}
      />
    )
    const ui = render(view(head, [remote]))
    const drag = (c: Commit) => {
      fireEvent.mouseDown(ui.getByText(c.summary), { button: 0 })
      fireEvent.mouseMove(document, { buttons: 1, clientY: 20 })
      fireEvent.mouseUp(document)
    }
    drag(remote)
    ui.rerender(view(head, [head]))
    drag(remote)
    ui.rerender(view(head, [remote, head]))
    drag(head)
    assert.equal(preview.mock.callCount(), 0)
    ui.rerender(view(head, [head]))
    drag(head)
    assert.equal(preview.mock.callCount(), 1)
    ui.rerender(view(remote, [remote]))
    drag(remote)
    assert.equal(preview.mock.callCount(), 2)
  })

  it('窄列表中的 HEAD 跟随本地分支最新提交，独立于行选中和推送状态', async t => {
    t.mock.getter(HTMLElement.prototype, 'offsetWidth', () => 240)
    t.mock.getter(HTMLElement.prototype, 'offsetHeight', () => 200)
    const commits = [head, older]
    const commitSHAs = commits.map(c => c.sha)
    const commitLookup = new Map(commits.map(c => [c.sha, c]))
    const view = (headSHA?: string) => (
      <CommitList
        compact={true}
        gitHubRepository={null}
        isLocalRepository={false}
        headSHA={headSHA}
        mainTip={headSHA}
        upstream="origin/main"
        commitSHAs={commitSHAs}
        commitLookup={commitLookup}
        selectedSHAs={[head.sha]}
        localCommitSHAs={[]}
        accounts={[]}
      />
    )
    const ui = render(view(older.sha))
    const row = (c: Commit) =>
      ui.getByText(c.summary).closest<HTMLElement>('.history-commit-entry')
    const strong = String(desktopToken.fontWeightStrong)
    const nodeColor = (c: Commit) =>
      row(c).querySelector('.commit-graph circle').getAttribute('fill')
    const localColor = nodeColor(older)
    assert.notEqual(localColor, desktopToken.colorInfo)
    assert.equal(nodeColor(head), desktopToken.colorInfo)
    for (const c of commits) {
      assert.equal(
        row(c).querySelector('.commit-graph path').getAttribute('stroke'),
        desktopToken.colorInfo
      )
    }
    assert.ok(row(older).contains(ui.getByText('HEAD')))
    assert.equal(row(older).style.fontWeight, strong)
    assert.equal(row(head).style.fontWeight, '')
    fireEvent.mouseEnter(ui.getByText('HEAD'))
    assert.ok(await ui.findByText('当前本地分支的最新提交'))
    ui.rerender(view(head.sha))
    assert.equal(nodeColor(head), localColor)
    assert.equal(
      row(older).querySelector('.commit-graph path').getAttribute('stroke'),
      localColor
    )
    assert.ok(row(head).contains(ui.getByText('HEAD')))
    assert.equal(row(older).style.fontWeight, '')
    assert.equal(row(head).style.fontWeight, strong)
    ui.rerender(view())
    assert.equal(ui.queryByText('HEAD'), null)
    assert.equal(row(head).style.fontWeight, '')
  })

  it('本地提交排序跳过远程提交，合并过的分支仍属于本地历史', t => {
    const incoming = commit('111', '远程提交', [older.sha])
    const merged = commit('222', '已合入的提交', [older.sha])
    const merge = commit('333', '合并提交', [head.sha, merged.sha])
    const commits = [incoming, merge, head, merged, older]
    const list = new CommitList({
      gitHubRepository: null,
      isLocalRepository: false,
      headSHA: merge.sha,
      upstream: 'origin/main',
      commitSHAs: commits.map(c => c.sha),
      commitLookup: new Map(commits.map(c => [c.sha, c])),
      selectedSHAs: [],
      localCommitSHAs: [],
      reorderingEnabled: true,
      isMultiCommitOperationInProgress: false,
      onDropCommitInsertion: t.mock.fn(),
      accounts: [],
    })
    const target = (c: Commit) =>
      list['getReorderTarget'](1, { type: DragType.Commit, commits: [c] })
    assert.equal(target(incoming), null)
    assert.deepEqual(target(merged), {
      baseCommit: null,
      lastRetainedCommitRef: '222^',
    })
    assert.equal(list['isContiguous']([0, 1]), false)
  })

  it('只标出远程独有的提交，修改和撤销始终指向本地 HEAD', async t => {
    t.mock.getter(HTMLElement.prototype, 'offsetWidth', () => 420)
    t.mock.getter(HTMLElement.prototype, 'offsetHeight', () => 400)
    const remote = commit('222', '远程更新', ['111'])
    const incoming = commit('111', '远程较早提交', [older.sha])
    const commits = [remote, head, incoming, older]
    const onAmend = t.mock.fn()
    const ui = render(
      <>
        <ContextMenuHost />
        <CommitList
          gitHubRepository={null}
          isLocalRepository={false}
          headSHA={head.sha}
          upstream="team/review"
          commitSHAs={commits.map(c => c.sha)}
          commitLookup={new Map(commits.map(c => [c.sha, c]))}
          selectedSHAs={[head.sha]}
          localCommitSHAs={[head.sha]}
          canUndoCommits={true}
          canAmendCommits={true}
          canResetToCommits={true}
          disableReordering={false}
          onKeyboardReorder={t.mock.fn()}
          isMultiCommitOperationInProgress={false}
          onResetToCommit={t.mock.fn()}
          onRevertCommit={t.mock.fn()}
          onUndoCommit={t.mock.fn()}
          onAmendCommit={onAmend}
          accounts={[]}
        />
      </>
    )
    const row = (c: Commit) =>
      ui.getByText(c.summary).closest('.history-commit-entry')
    assert.equal(ui.container.querySelectorAll('.incoming-indicator').length, 2)
    assert.ok(row(remote).querySelector('.incoming-indicator'))
    // 远程连线穿过本地提交所在行时，两条泳道保持各自的颜色。
    const strokes = (c: Commit) =>
      Array.from(row(c).querySelectorAll('.commit-graph path'), path =>
        path.getAttribute('stroke')
      )
    const localColor = row(head)
      .querySelector('.commit-graph circle')
      .getAttribute('fill')
    assert.notEqual(localColor, desktopToken.colorInfo)
    assert.deepEqual(strokes(head), [desktopToken.colorInfo, localColor])
    assert.deepEqual(strokes(incoming), [
      localColor,
      desktopToken.colorInfo,
      desktopToken.colorInfo,
    ])
    assert.ok(row(head).contains(ui.getByText('HEAD')))
    assert.ok(row(head).querySelector('.unpushed-indicator'))
    assert.ok(!row(older).querySelector('.incoming-indicator'))
    fireEvent.mouseEnter(row(incoming).querySelector('.incoming-indicator'))
    assert.ok(await ui.findByText('来自 team/review，尚未合入当前分支'))
    fireEvent.contextMenu(row(remote))
    assert.equal(ui.queryByText('修改提交'), null)
    assert.equal(ui.queryByText('撤销提交'), null)
    for (const name of ['重置到此提交', '还原此提交的更改', '调整提交顺序']) {
      assert.ok(ui.getByRole('menuitem', { name }).matches(':disabled'))
    }
    fireEvent.contextMenu(row(head))
    assert.ok(ui.getByText('撤销提交'))
    fireEvent.click(ui.getByText('修改提交'))
    assert.deepEqual(onAmend.mock.calls[0].arguments, [head, true])
  })
})

function setup(
  t: TestContext,
  { canResetToCommits = true, locked = false, inProgress = false } = {}
) {
  t.mock.getter(HTMLElement.prototype, 'offsetWidth', () => 320)
  t.mock.getter(HTMLElement.prototype, 'offsetHeight', () => 200)
  const onReset = t.mock.fn<(commit: Commit) => void>()
  const ui = render(
    <>
      <ContextMenuHost />
      <CommitList
        gitHubRepository={null}
        isLocalRepository={false}
        headSHA={head.sha}
        commitSHAs={[head.sha, older.sha]}
        commitLookup={new Map([head, older].map(c => [c.sha, c]))}
        selectedSHAs={[older.sha]}
        localCommitSHAs={[]}
        canResetToCommits={canResetToCommits}
        isMultiCommitOperationInProgress={inProgress}
        isAssistedCommitRepositoryLocked={locked}
        onResetToCommit={onReset}
        accounts={[]}
      />
    </>
  )
  const resetItem = (commit: Commit) => {
    fireEvent.contextMenu(ui.getByText(commit.summary))
    return ui.getByRole('menuitem', { name: '重置到此提交' })
  }
  return { resetItem, onReset }
}

describe('提交记录右键重置', () => {
  it('分支已同步时可重置到早期提交，不能重置到当前 HEAD', t => {
    const { resetItem, onReset } = setup(t)
    assert.ok(resetItem(head).matches(':disabled'))
    fireEvent.click(resetItem(older))
    assert.equal(onReset.mock.callCount(), 1)
    assert.deepEqual(onReset.mock.calls[0].arguments, [older])
  })

  it('历史视图不允许重置时禁用菜单项', t => {
    const { resetItem } = setup(t, { canResetToCommits: false })
    assert.ok(resetItem(older).matches(':disabled'))
  })

  it('仓库被锁定时禁用菜单项', t => {
    const { resetItem } = setup(t, { locked: true })
    assert.ok(resetItem(older).matches(':disabled'))
  })

  it('多提交操作进行中时禁用菜单项', t => {
    const { resetItem } = setup(t, { inProgress: true })
    assert.ok(resetItem(older).matches(':disabled'))
  })
})

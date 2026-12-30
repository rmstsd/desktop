import assert from 'node:assert/strict'
import { describe, it, type TestContext } from 'node:test'
import '../helpers/ui/setup'
import { fireEvent, render } from '@testing-library/react'
import { Commit } from '../../src/models/commit'
import { CommitIdentity } from '../../src/models/commit-identity'
import { CommitList } from '../../src/ui/history/commit-list'
import { ContextMenuHost } from '../../src/ui/lib/context-menu-host'

const author = new CommitIdentity('Test', 'test@example.org', new Date())
function commit(sha: string, summary: string, parents: string[] = []) {
  return new Commit(sha, sha, summary, '', author, author, parents, [], [])
}

const older = commit('abc', '初始提交')
const head = commit('def', '最新提交', [older.sha])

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

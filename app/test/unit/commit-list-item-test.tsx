import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import '../helpers/ui/setup'
import { fireEvent, render } from '@testing-library/react'
import { Branch, BranchType } from '../../src/models/branch'
import { Commit } from '../../src/models/commit'
import { CommitIdentity } from '../../src/models/commit-identity'
import { CommitListItem } from '../../src/ui/history/commit-list-item'

const author = new CommitIdentity(
  'Test',
  'test@example.org',
  new Date(2026, 11, 30, 14, 48, 59)
)
const commit = new Commit(
  'abc',
  'abc',
  '更新文档',
  '',
  author,
  author,
  [],
  [],
  ['v1']
)

function remote(name: string) {
  const ref = `refs/remotes/${name}`
  return new Branch(name, null, commit, BranchType.Remote, ref)
}

const branches = [
  remote('origin/main'),
  remote('upstream/dev'),
  new Branch('main', 'origin/main', commit, BranchType.Local, 'refs/heads/main'),
]

function renderItem(compact: boolean) {
  return render(
    <CommitListItem
      gitHubRepository={null}
      commit={commit}
      branchRefs={branches}
      compact={compact}
      selectedCommits={[]}
      showUnpushedIndicator={true}
      accounts={[]}
    />
  )
}

describe('提交历史分支标签', () => {
  it('优先显示远程和本地各一个分支，保留 Git 标签和未推送标记', () => {
    const ui = renderItem(false)
    assert.equal(ui.getByText('2026-12-30 14:48').title, '2026-12-30 14:48')
    assert.ok(ui.getByText('origin/main'))
    assert.ok(ui.getByText('main'))
    assert.ok(ui.getByText('+1'))
    assert.equal(ui.queryByText('upstream/dev'), null)
    assert.ok(ui.getByText('v1'))
    assert.ok(ui.container.querySelector('.unpushed-indicator'))
  })

  it('窄列表显示短名称和剩余分支数，悬停可查看所有完整名称', async () => {
    const ui = renderItem(true)
    assert.equal(ui.getByText('2026-12-30 14:48').title, '2026-12-30 14:48')
    assert.ok(ui.getByText('main'))
    fireEvent.mouseEnter(ui.getByText('+2'))
    assert.ok(await ui.findByText('origin/main、upstream/dev、main'))
  })
})

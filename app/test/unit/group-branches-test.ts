import { describe, it } from 'node:test'
import assert from 'node:assert'
import { groupBranches } from '../../src/ui/branches'
import { Branch, BranchType } from '../../src/models/branch'
import { CommitIdentity } from '../../src/models/commit-identity'

describe('Branches grouping', () => {
  const author = new CommitIdentity('Hubot', 'hubot@github.com', new Date())

  const branchTip = {
    sha: '300acef',
    author,
  }

  const currentBranch = new Branch(
    'master',
    null,
    branchTip,
    BranchType.Local,
    'refs/heads/master'
  )
  const defaultBranch = new Branch(
    'master',
    null,
    branchTip,
    BranchType.Local,
    'refs/heads/master'
  )
  const recentBranches = [
    new Branch(
      'some-recent-branch',
      null,
      branchTip,
      BranchType.Local,
      'refs/heads/some-recent-branch'
    ),
  ]
  const otherBranch = new Branch(
    'other-branch',
    null,
    branchTip,
    BranchType.Local,
    'refs/heads/other-branch'
  )

  const allBranches = [currentBranch, ...recentBranches, otherBranch]

  it('keeps a remote distinct from a local branch with the same display name', () => {
    const local = new Branch(
      'origin/topic',
      null,
      branchTip,
      BranchType.Local,
      'refs/heads/origin/topic'
    )
    const remote = new Branch(
      'origin/topic',
      null,
      branchTip,
      BranchType.Remote,
      'refs/remotes/origin/topic'
    )
    const groups = groupBranches(null, local, [local, remote], [local])
    assert.deepStrictEqual(
      groups.flatMap(group => group.items.map(item => item.id)),
      [local.ref, remote.ref]
    )
  })

  it('should group branches', () => {
    const groups = groupBranches(
      defaultBranch,
      currentBranch,
      allBranches,
      recentBranches
    )
    assert.equal(groups.length, 3)

    assert.equal(groups[0].identifier, 'default')
    let items = groups[0].items
    assert.equal(items[0].branch, defaultBranch)

    assert.equal(groups[1].identifier, 'recent')
    items = groups[1].items
    assert.equal(items[0].branch, recentBranches[0])

    assert.equal(groups[2].identifier, 'other')
    items = groups[2].items
    assert.equal(items[0].branch, otherBranch)
  })
})

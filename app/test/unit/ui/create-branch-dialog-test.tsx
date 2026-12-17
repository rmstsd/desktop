import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { ipcRenderer } from 'electron'
import * as React from 'react'
import { Branch, BranchType } from '../../../src/models/branch'
import { GitHubRepository } from '../../../src/models/github-repository'
import { Owner } from '../../../src/models/owner'
import { Repository } from '../../../src/models/repository'
import { TipState } from '../../../src/models/tip'
import { CreateBranch } from '../../../src/ui/create-branch'
import { createMockDispatcher } from '../../helpers/mock-dispatcher'
import { fireEvent, render, screen } from '../../helpers/ui/render'

function localBranch(name: string) {
  return new Branch(
    name,
    null,
    { sha: 'abcdef0' },
    BranchType.Local,
    `refs/heads/${name}`
  )
}

const main = localBranch('main')
const feature = localBranch('feature')
const props = {
  repository: new Repository('/repo', 1, null, false),
  defaultBranch: main,
  tip: { kind: TipState.Valid, branch: feature } as const,
  allBranches: [main, feature],
  upstreamGitHubRepository: null,
  upstreamDefaultBranch: null,
  initialName: 'new-branch',
  accounts: [],
  cachedRepoRulesets: new Map(),
  dispatcher: createMockDispatcher({}),
  onDismissed: () => {},
}

describe('Create branch dialog', () => {
  const previousSend = ipcRenderer.send
  before(() => {
    ipcRenderer.send = () => {}
  })
  after(() => {
    ipcRenderer.send = previousSend
  })

  it('creates from the current branch by default', t => {
    const createBranch = t.mock.fn()
    render(<CreateBranch {...props} createBranch={createBranch} />)
    assert.ok(
      screen.getByRole('radio', {
        hidden: true,
        name: 'feature',
        checked: true,
      })
    )
    fireEvent.click(screen.getByText('创建分支'))
    assert.deepEqual(createBranch.mock.calls[0].arguments, [
      'new-branch',
      null,
      false,
    ])
  })

  it('preserves an explicit choice of the default branch on refresh', t => {
    const createBranch = t.mock.fn()
    const view = render(<CreateBranch {...props} createBranch={createBranch} />)
    fireEvent.click(screen.getByRole('radio', { hidden: true, name: 'main' }))
    view.rerender(<CreateBranch {...props} createBranch={createBranch} />)
    fireEvent.click(screen.getByText('创建分支'))
    assert.deepEqual(createBranch.mock.calls[0].arguments, [
      'new-branch',
      'main',
      false,
    ])
  })

  it('distinguishes the current branch from a same-named upstream branch', t => {
    const createBranch = t.mock.fn()
    const owner = new Owner('owner', 'https://api.github.com', 1)
    const upstream = new Branch(
      'upstream/main',
      null,
      { sha: '1234567' },
      BranchType.Remote,
      'refs/remotes/upstream/main'
    )
    render(
      <CreateBranch
        {...props}
        tip={{ kind: TipState.Valid, branch: main }}
        upstreamGitHubRepository={new GitHubRepository('desktop', owner, 1)}
        upstreamDefaultBranch={upstream}
        createBranch={createBranch}
      />
    )
    assert.ok(
      screen.getByRole('radio', { hidden: true, name: 'main', checked: true })
    )
    fireEvent.click(
      screen.getByRole('radio', { hidden: true, name: 'upstream/main' })
    )
    fireEvent.click(screen.getByText('创建分支'))
    assert.deepEqual(createBranch.mock.calls[0].arguments, [
      'new-branch',
      'upstream/main',
      true,
    ])
  })

  it('uses an explicitly selected commit', t => {
    const createBranch = t.mock.fn()
    const commit = { sha: '1234567', summary: 'target' }
    render(
      <CreateBranch
        {...props}
        targetCommit={commit}
        createBranch={createBranch}
      />
    )
    assert.equal(screen.queryByRole('radio', { hidden: true }), null)
    fireEvent.click(screen.getByText('创建分支'))
    assert.deepEqual(createBranch.mock.calls[0].arguments, [
      'new-branch',
      commit.sha,
      false,
    ])
  })

  it('uses HEAD when detached', t => {
    const createBranch = t.mock.fn()
    render(
      <CreateBranch
        {...props}
        tip={{ kind: TipState.Detached, currentSha: '7654321' }}
        createBranch={createBranch}
      />
    )
    assert.equal(screen.queryByRole('radio', { hidden: true }), null)
    fireEvent.click(screen.getByText('创建分支'))
    assert.deepEqual(createBranch.mock.calls[0].arguments, [
      'new-branch',
      null,
      false,
    ])
  })
})

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { getBranches } from '../../../src/lib/git/for-each-ref'
import { setupLocalForkOfRepository } from '../../helpers/repositories'
import { UncommittedChangesStrategy } from '../../../src/models/uncommitted-changes-strategy'
import { writeFile, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { getStashes } from '../../../src/lib/git/stash'
import { rawGit, seed } from '../../helpers/assisted-commit'
import { createAssistedCommitRunHarness } from '../../helpers/assisted-commit-run'
import { getBranchOrError } from '../../helpers/git'
import { isolateGitConfig } from '../../helpers/git-config'

describe('AppStore branch actions', () => {
  it('does not stash before rejecting a remote with an unrelated local name collision', async t => {
    const origin = await seed(t, { file: 'base' })
    await rawGit(origin, ['branch', 'topic'])
    const local = await setupLocalForkOfRepository(t, origin)
    await rawGit(local, ['branch', 'topic'])
    const file = join(local.path, 'file')
    await writeFile(file, 'pending')
    const h = await createAssistedCommitRunHarness(t)
    const repository = await h.register(local)
    await h.appStore['gitStoreCache'].get(repository).loadBranches()
    const [remote] = await getBranches(repository, 'refs/remotes/origin/topic')
    const errors: Error[] = []
    const subscription = h.appStore.onDidError(error => errors.push(error))
    t.after(() => subscription.dispose())

    await h.dispatcher.checkoutBranch(
      repository,
      remote,
      UncommittedChangesStrategy.StashOnCurrentBranch
    )

    assert.equal(errors.length, 1)
    assert.equal(
      await rawGit(repository, ['branch', '--show-current']),
      'master'
    )
    assert.equal(await readFile(file, 'utf8'), 'pending')
    assert.deepEqual((await getStashes(repository)).desktopEntries, [])
  })

  it('deletes only the chosen remote when a local branch has its display name', async t => {
    const origin = await seed(t, { file: 'base' })
    await rawGit(origin, ['branch', 'topic'])
    const local = await setupLocalForkOfRepository(t, origin)
    await rawGit(local, ['branch', 'origin/topic'])
    const h = await createAssistedCommitRunHarness(t)
    const repository = await h.register(local)
    const [remote] = await getBranches(repository, 'refs/remotes/origin/topic')
    const sameName = await getBranchOrError(repository, remote.name)

    assert.equal(
      await h.dispatcher.deleteRemoteBranch(repository, remote),
      true
    )
    assert.deepEqual(await getBranches(origin, 'refs/heads/topic'), [])
    assert.deepEqual(await getBranches(repository, sameName.ref), [sameName])
  })

  it('deletes a differently named upstream only when requested', async t => {
    const origin = await seed(t, { file: 'base' })
    await rawGit(origin, ['branch', 'topic'])
    await rawGit(origin, ['branch', 'local'])
    const local = await setupLocalForkOfRepository(t, origin)
    await rawGit(local, ['branch', 'local', 'refs/remotes/origin/topic'])
    const h = await createAssistedCommitRunHarness(t)
    const repository = await h.register(local)
    const branch = await getBranchOrError(repository, 'local')

    assert.equal(
      await h.dispatcher.deleteLocalBranch(repository, branch, true),
      true
    )
    assert.deepEqual(await getBranches(repository, branch.ref), [])
    assert.deepEqual(await getBranches(origin, 'refs/heads/topic'), [])
    assert.ok(await getBranchOrError(origin, 'local'))
  })

  it('cancels both deletions if the confirmed upstream changed', async t => {
    const origin = await seed(t, { file: 'base' })
    await rawGit(origin, ['branch', 'topic'])
    const local = await setupLocalForkOfRepository(t, origin)
    await rawGit(local, ['branch', 'local', 'refs/remotes/origin/topic'])
    const h = await createAssistedCommitRunHarness(t)
    const repository = await h.register(local)
    const branch = await getBranchOrError(repository, 'local')
    await rawGit(repository, ['branch', '--unset-upstream', 'local'])
    const errors: Error[] = []
    const subscription = h.appStore.onDidError(error => errors.push(error))
    t.after(() => subscription.dispose())

    assert.equal(
      await h.dispatcher.deleteLocalBranch(repository, branch, true),
      false
    )
    assert.equal(errors.length, 1)
    assert.ok(await getBranchOrError(repository, 'local'))
    assert.ok(await getBranchOrError(origin, 'topic'))
  })

  it('leaves a detached HEAD in place when deleting a local branch', async t => {
    const source = await seed(t, { file: 'base' })
    await rawGit(source, ['branch', 'topic'])
    await rawGit(source, ['checkout', '--detach'])
    const h = await createAssistedCommitRunHarness(t)
    const repository = await h.register(source)
    const topic = await getBranchOrError(repository, 'topic')
    await h.appStore['gitStoreCache'].get(repository).loadBranches()

    assert.equal(await h.dispatcher.deleteLocalBranch(repository, topic), true)

    assert.equal(await rawGit(repository, ['branch', '--show-current']), '')
    assert.deepEqual(await getBranches(repository, topic.ref), [])
  })

  it('can leave the current branch for an existing local branch without a reflog', async t => {
    await isolateGitConfig(t)
    const source = await seed(t, { file: 'base' })
    await rawGit(source, ['branch', 'topic'])
    const h = await createAssistedCommitRunHarness(t)
    const repository = await h.register(source)
    const main = await getBranchOrError(repository, 'master')
    const topic = await getBranchOrError(repository, 'topic')
    await h.appStore['gitStoreCache'].get(repository).loadBranches()
    assert.equal(h.state(repository).branchesState.defaultBranch, null)

    assert.equal(await h.dispatcher.deleteLocalBranch(repository, main), true)

    assert.equal(await rawGit(repository, ['symbolic-ref', 'HEAD']), topic.ref)
    assert.deepEqual(await getBranches(repository, main.ref), [])
  })

  it('preserves an external checkout made while confirming deletion', async t => {
    const source = await seed(t, { file: 'base' })
    await rawGit(source, ['checkout', '-b', 'topic'])
    const h = await createAssistedCommitRunHarness(t)
    const repository = await h.register(source)
    const topic = await getBranchOrError(repository, 'topic')
    await h.appStore['gitStoreCache'].get(repository).loadBranches()
    await rawGit(repository, ['checkout', '--detach'])
    const errors: Error[] = []
    const subscription = h.appStore.onDidError(error => errors.push(error))
    t.after(() => subscription.dispose())

    assert.equal(await h.dispatcher.deleteLocalBranch(repository, topic), false)

    assert.equal(errors.length, 1)
    assert.equal(await rawGit(repository, ['branch', '--show-current']), '')
    assert.deepEqual(await getBranches(repository, topic.ref), [topic])
  })

  it('stops deletion when switching away fails', async t => {
    const source = await seed(t, { file: 'base' })
    await rawGit(source, ['checkout', '-b', 'topic'])
    await rawGit(source, ['checkout', 'master'])
    await rawGit(source, ['checkout', 'topic'])
    const h = await createAssistedCommitRunHarness(t)
    const repository = await h.register(source)
    const topic = await getBranchOrError(repository, 'topic')
    await h.appStore['gitStoreCache'].get(repository).loadBranches()
    await rawGit(repository, ['branch', '-d', 'master'])
    const errors: Error[] = []
    const subscription = h.appStore.onDidError(error => errors.push(error))
    t.after(() => subscription.dispose())

    assert.equal(await h.dispatcher.deleteLocalBranch(repository, topic), false)

    assert.equal(errors.length, 1)
    assert.equal(await rawGit(repository, ['symbolic-ref', 'HEAD']), topic.ref)
    assert.deepEqual(await getBranches(repository, topic.ref), [topic])
  })
})

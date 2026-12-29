import { describe, it } from 'node:test'
import assert from 'node:assert'

import { push } from '../../../src/lib/git/push'
import { createBranch } from '../../../src/lib/git/branch'
import { createTag, getAllTags } from '../../../src/lib/git/tag'
import { getBranchOrError, getTipOrError } from '../../helpers/git'
import { setupEmptyRepository } from '../../helpers/repositories'
import { makeCommit } from '../../helpers/repository-scaffolding'
import { IRemote } from '../../../src/models/remote'
import { exec } from 'dugite'
import { Repository } from '../../../src/models/repository'
import { createTempDirectory } from '../../helpers/temp'
import { writeFile } from 'fs/promises'

/**
 * Creates a bare clone of a repository to use as an upstream remote.
 * Bare repos accept pushes to any branch.
 */
async function createBareUpstream(
  t: import('node:test').TestContext,
  source: Repository
): Promise<string> {
  const barePath = await createTempDirectory(t)
  await exec(['clone', '--bare', source.path, barePath], source.path)
  return barePath
}

describe('git/push', () => {
  it('pushes commits to a local remote', async t => {
    const repo = await setupEmptyRepository(t)
    await makeCommit(repo, {
      entries: [{ path: 'README.md', contents: 'initial' }],
      commitMessage: 'initial commit',
    })

    // Create a bare upstream and add it as origin
    const barePath = await createBareUpstream(t, repo)
    await exec(['remote', 'add', 'origin', barePath], repo.path)

    // Create a new commit to push
    await makeCommit(repo, {
      entries: [{ path: 'new-file.txt', contents: 'new content' }],
      commitMessage: 'add new file',
    })

    const remote: IRemote = { name: 'origin', url: barePath }
    await push(repo, remote, 'master', 'master', null)

    // Verify the bare upstream received the commit
    const result = await exec(['log', '--oneline'], barePath)
    assert.ok(result.stdout.includes('add new file'))
  })

  it('sets the upstream for a new branch without pushing its same-named tag', async t => {
    const repo = await setupEmptyRepository(t)
    await makeCommit(repo, {
      entries: [{ path: 'README.md', contents: 'initial' }],
      commitMessage: 'initial commit',
    })

    const barePath = await createBareUpstream(t, repo)
    await exec(['remote', 'add', 'origin', barePath], repo.path)

    // Create and switch to a new branch
    await exec(['checkout', '-b', 'new-branch'], repo.path)
    await createTag(repo, 'new-branch', 'HEAD')
    await makeCommit(repo, {
      entries: [{ path: 'branch-file.txt', contents: 'branch content' }],
      commitMessage: 'branch commit',
    })

    const remote: IRemote = { name: 'origin', url: barePath }

    // Push with remoteBranch=null should set upstream
    await push(repo, remote, 'new-branch', null, null)

    // Verify the branch exists on the bare upstream
    const upstreamRepo = new Repository(barePath, -1, null, false)
    const branch = await getBranchOrError(upstreamRepo, 'new-branch')
    assert.strictEqual(branch.tip.sha, (await getTipOrError(repo)).sha)
    assert.strictEqual((await getAllTags(upstreamRepo)).size, 0)

    const upstream = await exec(
      ['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{upstream}'],
      repo.path
    )
    assert.equal(upstream.stdout.trim(), 'origin/new-branch')
  })

  it('targets the named upstream branch and only the selected tags', async t => {
    const repo = await setupEmptyRepository(t)
    await makeCommit(repo, {
      entries: [{ path: 'README.md', contents: 'initial' }],
    })
    const initial = await getTipOrError(repo)
    await createBranch(repo, 'published', null)
    await createTag(repo, 'published', 'HEAD')
    const barePath = await createBareUpstream(t, repo)
    const upstream = new Repository(barePath, -1, null, false)
    await exec(['remote', 'add', 'origin', barePath], repo.path)

    await makeCommit(repo, {
      entries: [{ path: 'README.md', contents: 'updated' }],
    })
    const updated = await getTipOrError(repo)
    await createBranch(repo, 'release', null)
    await createTag(repo, 'release', 'HEAD')
    await createTag(repo, 'v1', 'HEAD')
    await createTag(repo, 'unselected', 'HEAD')

    const remote = { name: 'origin', url: barePath }
    await push(repo, remote, 'master', 'published', ['release', 'refs/tags/v1'])

    const published = await getBranchOrError(upstream, 'published')
    assert.strictEqual(published.tip.sha, updated.sha)
    assert.strictEqual((await getTipOrError(upstream)).sha, initial.sha)
    assert.deepStrictEqual(
      await getAllTags(upstream),
      new Map([
        ['published', initial.sha],
        ['release', updated.sha],
        ['v1', updated.sha],
      ])
    )
  })

  it('pushes with force-with-lease', async t => {
    const repo = await setupEmptyRepository(t)
    await makeCommit(repo, {
      entries: [{ path: 'README.md', contents: 'initial' }],
      commitMessage: 'initial commit',
    })

    await makeCommit(repo, {
      entries: [{ path: 'README.md', contents: 'before rewrite' }],
      commitMessage: 'commit before rewrite',
    })

    const barePath = await createBareUpstream(t, repo)
    await exec(['remote', 'add', 'origin', barePath], repo.path)

    const remote: IRemote = { name: 'origin', url: barePath }
    await push(repo, remote, 'master', 'master', null)

    await exec(['reset', '--hard', 'HEAD~1'], repo.path)
    await writeFile(`${repo.path}/README.md`, 'rewritten history')
    await exec(['add', 'README.md'], repo.path)
    await exec(['commit', '-m', 'rewritten commit'], repo.path)

    await assert.rejects(push(repo, remote, 'master', 'master', null))

    await push(repo, remote, 'master', 'master', null, {
      forceWithLease: true,
    })

    // Verify the bare upstream has the rewritten commit
    const result = await exec(['log', '--oneline', '-1'], barePath)
    assert.ok(result.stdout.includes('rewritten commit'))
  })

  it('reports progress when callback is provided', async t => {
    const repo = await setupEmptyRepository(t)
    await makeCommit(repo, {
      entries: [{ path: 'README.md', contents: 'initial' }],
      commitMessage: 'initial commit',
    })

    const barePath = await createBareUpstream(t, repo)
    await exec(['remote', 'add', 'origin', barePath], repo.path)

    await makeCommit(repo, {
      entries: [{ path: 'file.txt', contents: 'content' }],
      commitMessage: 'new commit',
    })

    const remote: IRemote = { name: 'origin', url: barePath }
    const progressEvents: Array<{ kind: string }> = []

    await push(repo, remote, 'master', 'master', null, undefined, progress => {
      progressEvents.push({ kind: progress.kind })
    })

    // At minimum we should get the initial progress event
    assert.ok(progressEvents.length > 0, 'Expected at least one progress event')
    assert.equal(progressEvents[0].kind, 'push')
  })
})

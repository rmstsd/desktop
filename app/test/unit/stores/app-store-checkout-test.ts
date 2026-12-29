import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, it, type TestContext } from 'node:test'
import { CheckoutError } from '../../../src/lib/error-with-metadata'
import { createDesktopStashEntry, getStashes } from '../../../src/lib/git/stash'
import { UncommittedChangesStrategy } from '../../../src/models/uncommitted-changes-strategy'
import { rawGit, seed } from '../../helpers/assisted-commit'
import { createAssistedCommitRunHarness } from '../../helpers/assisted-commit-run'
import { getBranchOrError } from '../../helpers/git'

const { StashOnCurrentBranch, MoveToNewBranch } = UncommittedChangesStrategy

async function setup(t: TestContext, strategy = StashOnCurrentBranch) {
  const move = strategy === MoveToNewBranch
  const source = await seed(t, { file: move ? 'base\nunchanged\nend' : 'base' })
  const file = join(source.path, 'file')
  await rawGit(source, ['branch', 'topic'])
  const topic = await getBranchOrError(source, 'topic')
  await writeFile(file, 'previous')
  await createDesktopStashEntry(source, move ? 'topic' : 'master', [])
  const previous = await getStashes(source)
  if (move) {
    // Checkout must first stash our edit because the target changes this file.
    await writeFile(file, 'source\nunchanged\nend')
    await rawGit(source, ['commit', '-am', '修改主分支上的文件'])
  }
  await writeFile(file, move ? 'source\nunchanged\npending' : 'pending')
  const h = await createAssistedCommitRunHarness(t)
  const repository = await h.register(source)
  const errors: Error[] = []
  const subscription = h.appStore.onDidError(error => errors.push(error))
  t.after(() => subscription.dispose())
  const checkout = () =>
    h.dispatcher.checkoutBranch(repository, topic, strategy)
  const head = () => rawGit(repository, ['symbolic-ref', 'HEAD'])
  return { h, repository, file, previous, errors, checkout, head }
}

describe('AppStore branch checkout with local changes', () => {
  it('stays on the original branch when Git cannot save the stash', async t => {
    const { h, repository, file, previous, errors, checkout, head } =
      await setup(t)
    await writeFile(join(repository.path, '.git', 'refs', 'stash.lock'), '')

    await checkout()

    assert.equal(await head(), 'refs/heads/master')
    assert.equal(await readFile(file, 'utf8'), 'pending')
    assert.deepEqual(await getStashes(repository), previous)
    assert.equal(errors.length, 1)
    assert.ok(errors[0] instanceof CheckoutError)
    assert.equal(h.state(repository).checkoutProgress, null)
  })

  it('replaces the previous stash only after saving the pending changes', async t => {
    const { repository, file, previous, errors, checkout, head } =
      await setup(t)

    await checkout()

    assert.deepEqual(errors, [])
    assert.equal(await head(), 'refs/heads/topic')
    assert.equal(await readFile(file, 'utf8'), 'base')
    const { desktopEntries } = await getStashes(repository)
    assert.equal(desktopEntries.length, 1)
    assert.equal(desktopEntries[0].branchName, 'master')
    assert.notEqual(
      desktopEntries[0].stashSha,
      previous.desktopEntries[0].stashSha
    )
    assert.equal(
      await rawGit(repository, ['show', 'refs/stash:file']),
      'pending'
    )
  })

  it('never applies a pre-existing target stash as the temporary stash', async t => {
    const { h, repository, file, previous, errors, checkout, head } =
      await setup(t, MoveToNewBranch)
    // Simulate a push reporting success when no new stash was recorded.
    h.appStore['createStashEntry'] = async () => {
      await writeFile(file, 'source\nunchanged\nend')
      return true
    }

    await checkout()

    assert.deepEqual(await getStashes(repository), previous)
    assert.equal(await head(), 'refs/heads/master')
    assert.equal(errors.length, 1)
    assert.ok(errors[0] instanceof CheckoutError)
  })

  it('moves the changes and preserves the original target stash', async t => {
    const { repository, file, previous, errors, checkout, head } = await setup(
      t,
      MoveToNewBranch
    )

    await checkout()

    assert.deepEqual(errors, [])
    assert.equal(await head(), 'refs/heads/topic')
    assert.deepEqual(await getStashes(repository), previous)
    assert.equal(
      (await readFile(file, 'utf8')).replace(/\r\n/g, '\n'),
      'base\nunchanged\npending'
    )
  })
})

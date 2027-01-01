import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'
import { git } from '../../../src/lib/git/core'
import { addRemote, getRemoteURL } from '../../../src/lib/git/remote'
import { applyRemoteChange } from '../../../src/lib/git/remote-actions'
import { setupEmptyRepository } from '../../helpers/repositories'
import { isolateGitConfig } from '../../helpers/git-config'

describe('远程仓库菜单操作', () => {
  beforeEach(isolateGitConfig)

  it('远程改名后更新上游，取消关联保留本地分支和当前 HEAD', async t => {
    const repo = await setupEmptyRepository(t, 'main')
    const run = async (...args: string[]) =>
      (await git(args, repo.path, 'remote menu test')).stdout.trim()
    await run('commit', '--allow-empty', '-m', 'initial')
    const remote = await addRemote(repo, 'team', '/team')
    await run('update-ref', 'refs/remotes/team/release', 'HEAD')
    await run('branch', '--track', 'release', 'refs/remotes/team/release')
    const upstream = () =>
      run('for-each-ref', '--format=%(upstream)', 'refs/heads/release')
    assert.equal(await upstream(), 'refs/remotes/team/release')
    const edited = { name: 'upstream', url: '/changed' }
    await applyRemoteChange(repo, remote, { kind: 'edit', ...edited })
    assert.equal(await getRemoteURL(repo, 'team'), null)
    assert.equal(await getRemoteURL(repo, edited.name), edited.url)
    assert.equal(await upstream(), 'refs/remotes/upstream/release')
    await applyRemoteChange(repo, edited, { kind: 'remove' })
    assert.equal(await getRemoteURL(repo, edited.name), null)
    assert.equal(await upstream(), '')
    assert.equal(await run('branch', '--show-current'), 'main')
    assert.equal(
      await run('rev-parse', 'release'),
      await run('rev-parse', 'HEAD')
    )
  })

  it('不修改其他远程或确认后已变化的配置', async t => {
    const repo = await setupEmptyRepository(t)
    const remote = await addRemote(repo, 'origin', '/old')
    const other = await addRemote(repo, 'team', '/other')
    await assert.rejects(
      applyRemoteChange(repo, remote, { kind: 'edit', ...other })
    )
    await assert.rejects(
      applyRemoteChange(repo, { ...remote, url: '/stale' }, { kind: 'remove' })
    )
    assert.equal(await getRemoteURL(repo, 'origin'), '/old')
    assert.equal(await getRemoteURL(repo, 'team'), '/other')
  })
})

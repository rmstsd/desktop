import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'
import { git } from '../../../src/lib/git/core'
import { addRemote, getRemoteURL } from '../../../src/lib/git/remote'
import { applyRemoteChange } from '../../../src/lib/git/remote-actions'
import { setupEmptyRepository } from '../../helpers/repositories'
import { isolateGitConfig } from '../../helpers/git-config'

describe('远程仓库菜单操作', () => {
  beforeEach(isolateGitConfig)

  it('创建跟踪分支，改名后更新上游，取消关联保留本地分支和当前 HEAD', async t => {
    const repo = await setupEmptyRepository(t, 'main')
    const run = async (...args: string[]) =>
      (await git(args, repo.path, 'remote menu test')).stdout.trim()
    await run('commit', '--allow-empty', '-m', 'initial')
    const remote = await addRemote(repo, 'team', '/team')
    await run('config', 'branch.autoSetupMerge', 'false')
    const branches = ['feature/ui', 'release']
    for (const name of branches) {
      await run('update-ref', 'refs/remotes/team/' + name, 'HEAD')
    }
    await applyRemoteChange(repo, remote, { kind: 'track', branches })
    const upstream = (name: string) =>
      run('for-each-ref', '--format=%(upstream)', 'refs/heads/' + name)
    for (const name of branches) {
      assert.equal(await upstream(name), 'refs/remotes/team/' + name)
    }
    assert.equal(await run('branch', '--show-current'), 'main')
    await assert.rejects(
      applyRemoteChange(repo, remote, { kind: 'track', branches: ['main'] })
    )
    assert.equal(await upstream('main'), '')
    const edited = { name: 'upstream', url: '/changed' }
    await applyRemoteChange(repo, remote, { kind: 'edit', ...edited })
    assert.equal(await getRemoteURL(repo, 'team'), null)
    assert.equal(await getRemoteURL(repo, edited.name), edited.url)
    assert.equal(await upstream('release'), 'refs/remotes/upstream/release')
    await applyRemoteChange(repo, edited, { kind: 'remove' })
    assert.equal(await getRemoteURL(repo, edited.name), null)
    assert.equal(await upstream('release'), '')
    assert.equal(await run('branch', '--show-current'), 'main')
    assert.equal(
      await run('rev-parse', 'feature/ui'),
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

import assert from 'node:assert/strict'
import { describe, it, type TestContext } from 'node:test'
import { exec } from 'dugite'
import {
  searchHistory,
  type HistorySearchField,
} from '../../../src/lib/git/history-search'
import { getCommits } from '../../../src/lib/git/log'
import { setupEmptyRepository } from '../../helpers/repositories'
import { makeCommit, switchTo } from '../../helpers/repository-scaffolding'

const literal = 'fn(data[0]) + $value.*'

async function setupSearch(t: TestContext) {
  const repository = await setupEmptyRepository(t)
  await makeCommit(repository, {
    entries: [{ path: 'demo.ts', contents: `old = ${literal}\n` }],
    commitMessage: '初始化代码\n\nBody [v1.0] --all',
  })
  await makeCommit(repository, {
    entries: [{ path: 'demo.ts', contents: `new = ${literal}\n` }],
    commitMessage: 'Update Demo',
  })
  await exec(
    [
      'commit',
      '--amend',
      '--no-edit',
      '--author=Lin Wei <Lin+wei@example.invalid>',
    ],
    repository.path
  )
  await switchTo(repository, 'side')
  await makeCommit(repository, {
    entries: [{ path: 'demo.ts', contents: null }],
    commitMessage: 'Only on side',
  })
  await switchTo(repository, 'master')
  const commits = await getCommits(repository, 'side')
  const [side, updated, initial] = commits.map(c => c.sha)
  const lookup = new Map(commits.map(c => [c.sha, c]))
  const find = (field: HistorySearchField, text: string, allHistory = true) =>
    searchHistory(
      repository,
      { field, text, allHistory, onlyMatches: true },
      [updated, initial],
      lookup,
      new AbortController().signal
    )
  return { find, initial, updated, side }
}

describe('History search', () => {
  for (const global of [true, false]) {
    it(`matches literal messages, SHA fragments, names and emails in ${global ? 'all' : 'loaded'} commits`, async t => {
      const { find, initial, updated } = await setupSearch(t)
      const sha = initial.slice(5, 16).toUpperCase()
      for (const [field, text, expected] of [
        ['sha', sha, initial],
        ['sha', updated, updated],
        ['message', '初始化', initial],
        ['message', 'body [V1.0]', initial],
        ['message', '--all', initial],
        ['author', 'LIN WEI', updated],
        ['author', 'lin+WEI@EXAMPLE.INVALID', updated],
        ['message', '  update DEMO  ', updated],
      ] as const) {
        assert.deepEqual(await find(field, text, global), [expected])
        assert.deepEqual(await find('all', text, global), [expected])
      }
      assert.deepEqual(await find('message', 'lin+wei@', global), [])
      assert.deepEqual(await find('author', '初始化', global), [])
      assert.deepEqual(await find('sha', 'HEAD~1', global), [])
      assert.deepEqual(await find('all', literal, global), [])
      assert.deepEqual(await find('all', '   ', global), [])
    })
  }

  it('searches other refs only when requested and preserves commit order', async t => {
    const { find, initial, updated, side } = await setupSearch(t)
    assert.deepEqual(await find('message', 'only on side'), [side])
    assert.deepEqual(await find('all', 'only on side', false), [])
    assert.deepEqual(await find('sha', side, false), [])
    // A root addition, a changed line with the same occurrence count, and a deletion.
    assert.deepEqual(await find('content', literal.toUpperCase()), [
      side,
      updated,
      initial,
    ])
    assert.deepEqual(await find('content', literal, false), [updated, initial])
    assert.deepEqual(await find('content', 'old = '), [updated, initial])
    assert.deepEqual(await find('content', 'new = ', false), [updated])
    assert.deepEqual(await find('content', '[missing].*'), [])
  })

  it('handles an unborn HEAD and allows a superseded search to be cancelled', async t => {
    const repository = await setupEmptyRepository(t)
    const request = new AbortController()
    const find = () =>
      searchHistory(
        repository,
        { field: 'all', text: 'empty', allHistory: true, onlyMatches: true },
        [],
        new Map(),
        request.signal
      )
    assert.deepEqual(await find(), [])
    request.abort()
    await assert.rejects(find, { name: 'AbortError' })
  })
})

import assert from 'node:assert'
import { after, before, describe, it, mock } from 'node:test'
import type { TestContext } from 'node:test'
import { exec } from 'dugite'
import type { AppStore } from '../../../src/lib/stores/app-store'
import type { TestStatsDatabase } from '../../helpers/databases/test-stats-database'
import {
  ComparisonMode,
  HistoryScope,
  HistoryTabMode,
  RepositorySectionTab,
} from '../../../src/lib/app-state'
import { ComputedAction } from '../../../src/models/computed-action'
import { Branch, BranchType } from '../../../src/models/branch'
import { TipState } from '../../../src/models/tip'
import { setupEmptyRepository } from '../../helpers/repositories'
import { makeCommit } from '../../helpers/repository-scaffolding'

describe('AppStore history', () => {
  let appStore: AppStore
  let statsDb: TestStatsDatabase

  before(async () => {
    mock.module('../../../src/ui/main-process-proxy', {
      namedExports: {
        ...(await import('../../../src/ui/main-process-proxy')),
        getAppMenu: () => {},
      },
    })
    const { AppStore } = await import('../../../src/lib/stores/app-store')
    const { AliveStore } = await import('../../../src/lib/stores/alive-store')
    const { CopilotStore } = await import(
      '../../../src/lib/stores/copilot-store'
    )
    const { NotificationsStore } = await import(
      '../../../src/lib/stores/notifications-store'
    )
    const { PullRequestCoordinator } = await import(
      '../../../src/lib/stores/pull-request-coordinator'
    )
    const { createTestStores } = await import(
      '../../helpers/app-store-test-harness'
    )
    const { StatsStore } = await import('../../../src/lib/stats')
    const { TestStatsDatabase } = await import(
      '../../helpers/databases/test-stats-database'
    )
    const { TestActivityMonitor } = await import(
      '../../helpers/test-activity-monitor'
    )
    const { fakePost } = await import('../../fake-stats-post')

    mock.method(window, 'setTimeout', () => 0)
    mock.method(window, 'requestAnimationFrame', () => 0)
    mock.method(window, 'addEventListener', () => {})

    const stores = createTestStores()
    statsDb = new TestStatsDatabase()
    await statsDb.reset()
    const statsStore = new StatsStore(
      statsDb,
      new TestActivityMonitor(),
      fakePost
    )
    const coordinator = new PullRequestCoordinator(
      stores.pullRequestStore,
      stores.repositoriesStore
    )
    appStore = new AppStore(
      stores.gitHubUserStore,
      stores.cloningRepositoriesStore,
      stores.issuesStore,
      statsStore,
      stores.signInStore,
      stores.accountsStore,
      stores.repositoriesStore,
      coordinator,
      stores.repositoryStateCache,
      stores.apiRepositoriesStore,
      new NotificationsStore(
        stores.accountsStore,
        new AliveStore(stores.accountsStore),
        coordinator,
        statsStore,
        stores.repositoriesStore
      ),
      new CopilotStore(stores.accountsStore)
    )
  })

  after(() => {
    statsDb?.close()
    mock.restoreAll()
  })

  async function setupHistory(t: TestContext) {
    const repository = await setupEmptyRepository(t)
    const cache = appStore['repositoryStateCache']
    const gitStore = appStore['gitStoreCache'].get(repository)
    t.after(() => appStore['gitStoreCache'].remove(repository))
    cache.updateCompareState(repository, () => ({
      formState: { kind: HistoryTabMode.History },
      tip: 'second',
      commitSHAs: ['second', 'initial'],
    }))
    return { repository, cache, gitStore }
  }

  const main = new Branch(
    'main',
    null,
    { sha: 'second' },
    BranchType.Local,
    'refs/heads/main'
  )
  const topic = new Branch(
    'topic',
    'origin/topic',
    { sha: 'second' },
    BranchType.Local,
    'refs/heads/topic'
  )
  const remoteTopic = new Branch(
    'origin/topic',
    null,
    { sha: 'remote' },
    BranchType.Remote,
    'refs/remotes/origin/topic'
  )

  async function setupScopedHistory(t: TestContext) {
    const { repository, cache, gitStore } = await setupHistory(t)
    t.mock.method(
      appStore,
      '_loadChangedFilesForCurrentSelection',
      async () => {}
    )
    cache.updateBranchesState(repository, () => ({
      tip: { kind: TipState.Valid, branch: main },
      allBranches: [main, topic],
      historyBranches: [main, topic, remoteTopic],
    }))
    appStore._changeCommitSelection(repository, ['initial'], true)

    const show = (scope: HistoryScope) =>
      appStore._executeCompare(repository, {
        kind: HistoryTabMode.History,
        scope,
      })

    const getScope = () => {
      const { formState } = cache.get(repository).compareState
      assert.ok(formState.kind === HistoryTabMode.History)
      return formState.scope ?? 'current'
    }

    return { repository, cache, gitStore, show, getScope }
  }

  const query = {
    field: 'message',
    text: 'example',
    allHistory: true,
    onlyMatches: true,
  } as const

  it('loads uncached matches and restores the original history after multiple searches', async t => {
    const { repository, gitStore, cache } = await setupScopedHistory(t)
    await makeCommit(repository, {
      entries: [{ path: 'a', contents: 'old' }],
      commitMessage: 'Older example',
    })
    await makeCommit(repository, {
      entries: [{ path: 'a', contents: 'new' }],
      commitMessage: 'Recent example',
    })
    const state = () => cache.get(repository)
    cache.update(repository, () => ({ commitLookup: gitStore.commitLookup }))
    const before = state().compareState.commitSHAs
    const { signal } = new AbortController()
    await appStore._searchHistory(repository, query, signal)
    const results = state().compareState.commitSHAs
    assert.deepStrictEqual(
      results.map(sha => state().commitLookup.get(sha)?.summary),
      ['Recent example', 'Older example']
    )
    assert.deepStrictEqual(state().commitSelection.shas, [results[0]])
    await appStore._searchHistory(
      repository,
      { ...query, text: 'older' },
      signal
    )
    assert.deepStrictEqual(state().compareState.commitSHAs, [results[1]])
    assert.deepStrictEqual(state().commitSelection.shas, [results[1]])
    await appStore._searchHistory(repository, undefined, signal)
    assert.strictEqual(state().compareState.search, undefined)
    assert.strictEqual(state().compareState.commitSHAs, before)
    assert.deepStrictEqual(state().commitSelection.shas, ['initial'])
  })

  it('keeps unmatched context on refresh, and selecting the current branch exits search', async t => {
    const { repository, cache, gitStore } = await setupScopedHistory(t)
    const state = () => cache.get(repository)
    const original = state().compareState.commitSHAs
    t.mock.method(gitStore, 'loadLocalCommits', async () => [])
    const load = t.mock.method(gitStore, 'loadCommitBatch', async () => [])
    await appStore._searchHistory(
      repository,
      { ...query, allHistory: false, onlyMatches: false },
      new AbortController().signal
    )
    await appStore._loadNextCommitBatch(repository)
    await appStore._changeRepositorySection(
      repository,
      RepositorySectionTab.History
    )
    assert.strictEqual(state().compareState.commitSHAs, original)
    assert.deepStrictEqual(state().compareState.search?.matches, [])
    assert.deepStrictEqual(state().commitSelection.shas, [])
    await appStore._showHistory(repository, {
      kind: HistoryTabMode.History,
      scope: 'current',
    })
    assert.strictEqual(state().compareState.search, undefined)
    assert.deepStrictEqual(state().commitSelection.shas, ['initial'])
    assert.strictEqual(load.mock.callCount(), 0)
  })

  it('pages only through search results and rejects a late page after clearing', async t => {
    const { repository, cache, gitStore } = await setupScopedHistory(t)
    const original = cache.get(repository).compareState.commitSHAs
    const matches = ['first', 'second', 'third']
    cache.updateCompareState(repository, () => ({
      search: {
        query,
        matches,
        originalCommitSHAs: original,
        originalSelection: { shas: ['initial'], isContiguous: true },
      },
      commitSHAs: ['first'],
    }))
    const load = t.mock.method(gitStore, 'loadSearchBatch', async () => [
      'second',
    ])
    await appStore._loadNextCommitBatch(repository)
    assert.deepStrictEqual(load.mock.calls[0].arguments, [matches, 1])
    assert.deepStrictEqual(cache.get(repository).compareState.commitSHAs, [
      'first',
      'second',
    ])
    load.mock.mockImplementationOnce(async () => {
      await appStore._searchHistory(
        repository,
        undefined,
        new AbortController().signal
      )
      return ['third']
    })
    await appStore._loadNextCommitBatch(repository)
    assert.strictEqual(cache.get(repository).compareState.commitSHAs, original)
    assert.strictEqual(cache.get(repository).compareState.search, undefined)
  })

  it('discards search hits when the branch changes during loading', async t => {
    const { repository, cache, gitStore, show } = await setupScopedHistory(t)
    t.mock.method(gitStore, 'loadCommitBatch', async () => ['remote'])
    t.mock.method(gitStore, 'loadSearchBatch', async () => {
      await show({ ref: remoteTopic.ref })
      return ['stale']
    })
    await appStore._searchHistory(
      repository,
      query,
      new AbortController().signal
    )
    const { compareState, commitSelection } = cache.get(repository)
    assert.strictEqual(compareState.search, undefined)
    assert.deepStrictEqual(compareState.commitSHAs, ['remote'])
    assert.deepStrictEqual(commitSelection.shas, ['remote'])
  })

  it('keeps the latest preview when comparing another branch before the first preview finishes', async t => {
    const { repository, cache, gitStore } = await setupScopedHistory(t)
    t.mock.getter(gitStore, 'tip', () => ({
      kind: TipState.Valid,
      branch: main,
    }))
    t.mock.method(gitStore, 'loadLocalCommits', async () => [])
    t.mock.method(gitStore, 'getCompareCommits', async () => ({
      ahead: 0,
      behind: 1,
      commits: [],
    }))
    const compare = (branch: Branch) =>
      appStore._showHistory(repository, {
        kind: HistoryTabMode.Compare,
        comparisonMode: ComparisonMode.Behind,
        branch,
      })
    const original = appStore['setupMergabilityPromise']
    t.after(() => {
      appStore['setupMergabilityPromise'] = original
    })
    appStore['setupMergabilityPromise'] = async (_, base, branch) => {
      assert.strictEqual(base, main)
      if (branch === topic) {
        await compare(remoteTopic)
        return { kind: ComputedAction.Conflicts, conflictedFiles: 1 }
      }
      return { kind: ComputedAction.Clean }
    }

    await compare(topic)

    const { selectedSection, compareState } = cache.get(repository)
    assert.strictEqual(selectedSection, RepositorySectionTab.History)
    assert.ok(compareState.formState.kind === HistoryTabMode.Compare)
    assert.strictEqual(compareState.formState.comparisonBranch, remoteTopic)
    assert.strictEqual(compareState.mergeStatus?.kind, ComputedAction.Clean)
  })

  for (const branch of [undefined, topic, remoteTopic]) {
    it(`loads and paginates ${
      branch?.ref ?? 'all branches'
    } independently of HEAD`, async t => {
      const { repository, cache, gitStore, show, getScope } =
        await setupScopedHistory(t)
      const scope = branch ? { ref: branch.ref } : 'all'
      const first = branch?.tip.sha ?? 'remote'
      const load = t.mock.method(
        gitStore,
        'loadCommitBatch',
        async (
          _ref: string | ReadonlyArray<string> | undefined,
          skip: number
        ) =>
          skip === 0 ? [first, 'initial'] : ['older']
      )
      t.mock.getter(gitStore, 'localCommitSHAs', () => ['initial'])
      const localLoad = t.mock.method(
        gitStore,
        'loadLocalCommits',
        async () => ['local']
      )

      await show(scope)

      // The previously selected commit also exists in the new history.
      assert.deepStrictEqual(getScope(), scope)
      assert.deepStrictEqual(cache.get(repository).commitSelection.shas, [
        first,
      ])

      await appStore._loadNextCommitBatch(repository)

      const revisions =
        branch === undefined
          ? undefined
          : branch === topic
            ? [topic.ref, remoteTopic.ref]
            : remoteTopic.ref

      assert.deepStrictEqual(
        load.mock.calls.map(call => call.arguments),
        [
          [revisions, 0],
          [revisions, 2],
        ]
      )
      assert.strictEqual(localLoad.mock.callCount(), 0)
      assert.deepStrictEqual(cache.get(repository).compareState.commitSHAs, [
        first,
        'initial',
        'older',
      ])
      assert.deepStrictEqual(cache.get(repository).branchesState.tip, {
        kind: TipState.Valid,
        branch: main,
      })
    })
  }

  it('当前分支只加入实际跟踪的远程提交，并在远端更新和本地分叉时刷新', async t => {
    const { repository, cache, gitStore, show } = await setupScopedHistory(t)
    const git = async (...args: string[]) => {
      const result = await exec(args, repository.path)
      assert.strictEqual(result.exitCode, 0, result.stderr)
      return result.stdout.trim()
    }
    await makeCommit(repository, {
      entries: [{ path: 'a', contents: 'base' }],
    })
    const base = await git('rev-parse', 'HEAD')
    const ref = await git('symbolic-ref', 'HEAD')
    const upstream = 'team/feature/review'
    const upstreamRef = 'refs/remotes/' + upstream
    const refresh = async (local: string, remote: string) => {
      await git('update-ref', upstreamRef, remote)
      const branch = new Branch(
        ref.slice('refs/heads/'.length),
        upstream,
        { sha: local },
        BranchType.Local,
        ref
      )
      const tracking = new Branch(
        upstream,
        null,
        { sha: remote },
        BranchType.Remote,
        upstreamRef
      )
      cache.updateBranchesState(repository, () => ({
        tip: { kind: TipState.Valid, branch },
        allBranches: [branch],
        historyBranches: [branch, tracking, remoteTopic],
      }))
      await show('current')
      return cache.get(repository).compareState.commitSHAs
    }
    const remoteCommit = (parent: string, subject: string) =>
      git('commit-tree', 'HEAD^{tree}', '-p', parent, '-m', subject)
    const other = await remoteCommit(base, 'unrelated')
    await git('update-ref', remoteTopic.ref, other)
    assert.deepStrictEqual(await refresh(base, base), [base])
    const first = await remoteCommit(base, 'incoming')
    assert.deepStrictEqual(await refresh(base, first), [first, base])
    const second = await remoteCommit(first, 'incoming again')
    const history = await refresh(base, second)
    assert.deepStrictEqual(history, [second, first, base])
    assert.strictEqual(
      gitStore.commitLookup.get(second)?.summary,
      'incoming again'
    )
    assert.strictEqual(await git('rev-parse', 'HEAD'), base)
    await makeCommit(repository, {
      entries: [{ path: 'a', contents: 'local' }],
    })
    const local = await git('rev-parse', 'HEAD')
    const diverged = await refresh(local, second)
    assert.deepStrictEqual(
      [...diverged].sort(),
      [local, second, first, base].sort()
    )
    assert.strictEqual(diverged.at(-1), base)
  })

  it('当前分支翻页沿用两个起点，跟踪引用消失后恢复本地历史', async t => {
    const { repository, cache, gitStore, show } = await setupScopedHistory(t)
    cache.updateBranchesState(repository, () => ({
      tip: { kind: TipState.Valid, branch: topic },
    }))
    cache.update(repository, () => ({ aheadBehind: { ahead: 2, behind: 1 } }))
    t.mock.getter(gitStore, 'localCommitSHAs', () => ['second'])
    const localLoad = t.mock.method(gitStore, 'loadLocalCommits', async () => [
      'local',
    ])
    const load = t.mock.method(
      gitStore,
      'loadCommitBatch',
      async (revision, skip) =>
        skip > 0
          ? ['local', 'initial']
          : revision === 'HEAD'
            ? ['second']
            : ['second', 'remote']
    )
    await show('current')
    await appStore._initializeCompare(repository)
    await appStore._loadNextCommitBatch(repository)
    assert.deepStrictEqual(localLoad.mock.calls[0].arguments, [topic, 1])
    assert.deepStrictEqual(cache.get(repository).compareState.commitSHAs, [
      'second',
      'remote',
      'local',
      'initial',
    ])
    cache.updateBranchesState(repository, () => ({
      historyBranches: [main, topic],
    }))
    await appStore._initializeCompare(repository)
    assert.deepStrictEqual(
      load.mock.calls.map(call => call.arguments),
      [
        [['HEAD', remoteTopic.ref], 0],
        [['HEAD', remoteTopic.ref], 2],
        ['HEAD', 0],
      ]
    )
    assert.deepStrictEqual(cache.get(repository).compareState.commitSHAs, [
      'second',
    ])
  })

  it('reloads paired branch history when the remote tip changes', async t => {
    const { repository, cache, gitStore, show } = await setupScopedHistory(t)
    const load = t.mock.method(gitStore, 'loadCommitBatch', async () => [
      'second',
      'initial',
    ])

    await show({ ref: topic.ref })
    cache.updateBranchesState(repository, () => ({
      historyBranches: [
        main,
        topic,
        new Branch(
          remoteTopic.name,
          null,
          { sha: 'remote-updated' },
          BranchType.Remote,
          remoteTopic.ref
        ),
      ],
    }))
    await appStore._initializeCompare(repository)

    assert.strictEqual(load.mock.callCount(), 2)
    assert.deepStrictEqual(load.mock.calls.map(call => call.arguments), [
      [[topic.ref, remoteTopic.ref], 0],
      [[topic.ref, remoteTopic.ref], 0],
    ])
  })

  it('uses a local branch upstream before the remote branch list is loaded', async t => {
    const { repository, cache, gitStore, show } = await setupScopedHistory(t)
    cache.updateBranchesState(repository, () => ({
      historyBranches: undefined,
    }))
    const load = t.mock.method(gitStore, 'loadCommitBatch', async () => [
      'second',
    ])

    await show({ ref: topic.ref })

    assert.deepStrictEqual(load.mock.calls[0]?.arguments, [
      [topic.ref, 'refs/remotes/origin/topic'],
      0,
    ])
  })

  it('restores HEAD history when switching back from all branches', async t => {
    const { repository, cache, gitStore, show, getScope } =
      await setupScopedHistory(t)
    const load = t.mock.method(
      gitStore,
      'loadCommitBatch',
      async (ref?: string) =>
        ref === 'HEAD' ? ['second', 'initial'] : ['remote', 'second', 'initial']
    )

    await show('all')
    await appStore._initializeCompare(repository)
    assert.strictEqual(getScope(), 'all')

    await show('current')

    assert.strictEqual(getScope(), 'current')
    assert.deepStrictEqual(load.mock.calls.at(-1)?.arguments, ['HEAD', 0])
    assert.deepStrictEqual(cache.get(repository).compareState.commitSHAs, [
      'second',
      'initial',
    ])
    assert.deepStrictEqual(cache.get(repository).commitSelection.shas, [
      'second',
    ])
  })

  it('keeps the selected ref across refreshes until the branch disappears', async t => {
    const { repository, cache, gitStore, show, getScope } =
      await setupScopedHistory(t)
    const scope = { ref: remoteTopic.ref }
    t.mock.method(
      gitStore,
      'loadCommitBatch',
      async (ref?: string | ReadonlyArray<string>) => {
        const first = typeof ref === 'string' ? ref : ref?.[0]
        return first === remoteTopic.ref ? ['remote'] : ['second']
      }
    )

    await show(scope)
    await appStore._initializeCompare(repository)
    assert.deepStrictEqual(getScope(), scope)
    assert.deepStrictEqual(cache.get(repository).compareState.commitSHAs, [
      'remote',
    ])

    cache.updateBranchesState(repository, () => ({
      historyBranches: [main, topic],
    }))
    await appStore._initializeCompare(repository)

    assert.strictEqual(getScope(), 'current')
    assert.deepStrictEqual(cache.get(repository).compareState.commitSHAs, [
      'second',
    ])
    assert.deepStrictEqual(cache.get(repository).commitSelection.shas, [
      'second',
    ])
  })

  for (const target of [remoteTopic, main]) {
    it(`ignores a late response after switching to ${target.name}`, async t => {
      const { repository, cache, gitStore, show, getScope } =
        await setupScopedHistory(t)
      const scope = target === main ? 'current' : { ref: target.ref }
      const commits = [target.tip.sha, 'initial']
      const load = t.mock.method(
        gitStore,
        'loadCommitBatch',
        async () => commits
      )
      load.mock.mockImplementationOnce(async () => {
        await show(scope)
        return ['late']
      })

      await show('all')

      const { compareState, commitSelection } = cache.get(repository)
      assert.deepStrictEqual(getScope(), scope)
      assert.deepStrictEqual(compareState.commitSHAs, commits)
      assert.ok(commits.includes(commitSelection.shas[0]))
    })
  }

  for (const batch of [[], ['initial']]) {
    it(`keeps refreshed history when a stale batch returns ${
      batch.length === 0 ? 'no commits' : 'an already loaded commit'
    }`, async t => {
      const { repository, cache, gitStore } = await setupHistory(t)
      const refreshed = ['third', 'second', 'initial']
      const load = t.mock.method(gitStore, 'loadCommitBatch', async () => {
        cache.updateCompareState(repository, () => ({
          tip: 'third',
          commitSHAs: refreshed,
        }))
        return batch
      })

      await appStore._loadNextCommitBatch(repository)

      assert.deepStrictEqual(load.mock.calls[0].arguments, ['HEAD', 2])
      assert.strictEqual(
        cache.get(repository).compareState.commitSHAs,
        refreshed
      )
      assert.strictEqual(cache.get(repository).compareState.tip, 'third')
    })
  }

  it('keeps refreshed history when a local commit batch finishes late', async t => {
    const { repository, cache, gitStore } = await setupHistory(t)
    cache.updateBranchesState(repository, () => ({
      tip: { kind: TipState.Valid, branch: main },
    }))
    gitStore['_localCommitSHAs'] = ['second', 'initial']
    const refreshed = ['third', 'second', 'initial']
    const localLoad = t.mock.method(gitStore, 'loadLocalCommits', async () => {
      cache.updateCompareState(repository, () => ({
        tip: 'third',
        commitSHAs: refreshed,
      }))
      return ['older']
    })
    const load = t.mock.method(gitStore, 'loadCommitBatch', async () => [])

    await appStore._loadNextCommitBatch(repository)

    assert.deepStrictEqual(localLoad.mock.calls[0].arguments, [main, 2])
    assert.strictEqual(load.mock.callCount(), 0)
    assert.strictEqual(cache.get(repository).compareState.commitSHAs, refreshed)
  })

  it('paginates the graph in HEAD order when published and local commits interleave', async t => {
    const { repository, cache, gitStore } = await setupScopedHistory(t)
    cache.updateCompareState(repository, () => ({
      commitSHAs: ['second', 'published-tip', 'initial'],
    }))
    gitStore['_localCommitSHAs'] = ['second', 'initial']
    const localLoad = t.mock.method(gitStore, 'loadLocalCommits', async () => [
      'local',
    ])
    const load = t.mock.method(gitStore, 'loadCommitBatch', async () => [
      'published',
      'local',
      'base',
    ])

    await appStore._loadNextCommitBatch(repository)

    assert.deepStrictEqual(localLoad.mock.calls[0].arguments, [main, 2])
    assert.deepStrictEqual(load.mock.calls[0].arguments, ['HEAD', 3])
    assert.deepStrictEqual(cache.get(repository).compareState.commitSHAs, [
      'second',
      'published-tip',
      'initial',
      'published',
      'local',
      'base',
    ])
  })

  it('appends the next batch when history has not been refreshed', async t => {
    const { repository, cache, gitStore } = await setupHistory(t)
    const load = t.mock.method(gitStore, 'loadCommitBatch', async () => [
      'older',
    ])

    await appStore._loadNextCommitBatch(repository)

    assert.deepStrictEqual(load.mock.calls[0].arguments, ['HEAD', 2])
    assert.deepStrictEqual(cache.get(repository).compareState.commitSHAs, [
      'second',
      'initial',
      'older',
    ])
    assert.strictEqual(cache.get(repository).compareState.tip, 'second')
  })
})

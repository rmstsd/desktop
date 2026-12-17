import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it, TestContext } from 'node:test'
import { ipcRenderer } from 'electron'
import * as React from 'react'
import {
  ComparisonMode,
  FoldoutType,
  HistoryScope,
  HistoryTabMode,
  IRepositoryState,
  RepositorySectionTab,
} from '../../../src/lib/app-state'
import { dragAndDropManager } from '../../../src/lib/drag-and-drop-manager'
import { ISerializableMenuItem } from '../../../src/lib/menu-item'
import { Branch, BranchType } from '../../../src/models/branch'
import { DragType } from '../../../src/models/drag-drop'
import { Repository } from '../../../src/models/repository'
import { TipState } from '../../../src/models/tip'
import { Popup, PopupType } from '../../../src/models/popup'
import { BranchSidebar } from '../../../src/ui/branches/branch-sidebar'
import { createTestRepositoryStateCache } from '../../helpers/app-store-test-harness'
import { createMockDispatcher } from '../../helpers/mock-dispatcher'
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '../../helpers/ui/render'

/** Give the virtualized list a visible viewport in jsdom. */
class ListResizeObserver implements ResizeObserver {
  public constructor(private readonly callback: ResizeObserverCallback) {}

  public observe(target: Element) {
    Object.defineProperties(target, {
      offsetWidth: { configurable: true, value: 180 },
      offsetHeight: { configurable: true, value: 400 },
    })
    this.callback(
      [
        {
          target,
          contentRect: new DOMRect(0, 0, 180, 400),
          borderBoxSize: [],
          contentBoxSize: [],
          devicePixelContentBoxSize: [],
        },
      ],
      this
    )
  }

  public disconnect() {}
  public unobserve() {}
}

function branch(
  name: string,
  type = BranchType.Local,
  upstream: string | null = null
) {
  const prefix = type === BranchType.Local ? 'heads' : 'remotes'
  return new Branch(
    name,
    upstream,
    { sha: '123' },
    type,
    `refs/${prefix}/${name}`
  )
}

const main = branch('main', BranchType.Local, 'origin/main')
const local = branch('feature')
const remote = branch('origin/topic', BranchType.Remote)
const tracked = branch('origin/main', BranchType.Remote)
const hidden = branch('github-desktop-abc/topic', BranchType.Remote)

function setup() {
  const repository = new Repository('/test-repository', 1, null, false)
  const initial = createTestRepositoryStateCache().get(repository)
  const repositoryState = {
    ...initial,
    branchesState: {
      ...initial.branchesState,
      tip: { kind: TipState.Valid, branch: main } as const,
      allBranches: [local, remote, hidden, main],
    },
  }
  const checkouts = new Array<Branch>()
  const history = new Array<HistoryScope>()
  const popups = new Array<Popup>()
  const operations = new Array<[string, Branch | null | undefined]>()
  const dispatcher = createMockDispatcher({
    showBranchHistory: async (repo, scope) => {
      assert.equal(repo, repository)
      history.push(scope)
    },
    showBranchComparison: async (repo, target) => {
      assert.equal(repo, repository)
      operations.push(['compare', target])
    },
    startMergeBranchOperation: (repo, squash, target) => {
      assert.equal(repo, repository)
      operations.push([squash ? 'squash' : 'merge', target])
    },
    showRebaseDialog: async (repo, target) => {
      assert.equal(repo, repository)
      operations.push(['rebase', target])
    },
    checkoutBranch: async (repo, target) => {
      assert.equal(repo, repository)
      checkouts.push(target)
      return repo
    },
    showPopup: async popup => {
      popups.push(popup)
    },
    getBranchAheadBehind: async (repo, target) => {
      assert.equal(repo, repository)
      assert.equal(target, local)
      return { ahead: 1, behind: 0 }
    },
  })
  return {
    props: {
      repository,
      repositoryState,
      dispatcher,
      width: { value: 180, min: 146, max: 480 },
    },
    checkouts,
    history,
    popups,
    operations,
  }
}

function mockContextMenu(t: TestContext) {
  const menus = new Array<ReadonlyArray<ISerializableMenuItem>>()
  const clipboard = new Array<string>()
  let selected: string | undefined
  t.mock.method(
    ipcRenderer,
    'invoke',
    async (
      channel: string,
      arg: ReadonlyArray<ISerializableMenuItem> | string
    ) => {
      if (channel === 'write-clipboard-text') {
        assert.equal(typeof arg, 'string')
        clipboard.push(String(arg))
        return
      }

      assert.equal(channel, 'show-contextual-menu')
      assert.ok(Array.isArray(arg))
      menus.push(arg)
      const index = arg.findIndex(
        item =>
          item.label === selected &&
          item.enabled !== false &&
          item.type !== 'separator'
      )
      return index === -1 ? null : [index]
    }
  )

  return {
    clipboard,
    async open(target: Branch, label?: string) {
      const row = await screen.findByText(target.name, { exact: true })
      const previous = menus.length
      selected = label
      fireEvent.contextMenu(row)
      await waitFor(() => assert.equal(menus.length, previous + 1))
      return menus[previous]
    },
  }
}

function enabledMenuLabels(items: ReadonlyArray<ISerializableMenuItem>) {
  return items
    .filter(item => item.enabled !== false && item.type !== 'separator')
    .map(item => item.label)
}

describe('BranchSidebar', () => {
  let original: typeof ResizeObserver
  beforeEach(() => {
    original = window.ResizeObserver
    window.ResizeObserver = ListResizeObserver
  })

  afterEach(() => {
    window.ResizeObserver = original
  })

  it('marks the working branch in place and opens history without changing branches', async () => {
    const { props, checkouts, history } = setup()
    const view = render(<BranchSidebar {...props} />)

    await screen.findByText('远程分支')
    assert.notEqual(
      document.activeElement,
      screen.getByPlaceholderText('筛选分支')
    )
    assert.ok(screen.getByText('本地分支'))
    assert.equal(
      view.container.querySelector('.branch-entry.current')?.textContent,
      'main'
    )
    assert.deepEqual(
      Array.from(
        view.container.querySelectorAll('.branch-name'),
        e => e.textContent
      ),
      ['feature', 'main', 'origin/topic']
    )

    assert.equal(
      view.container.querySelector(
        '.branch-sidebar-header, .branch-history-scopes'
      ),
      null
    )
    assert.equal(screen.queryByRole('button', { name: '新建分支' }), null)
    fireEvent.click(screen.getByText('main'))
    fireEvent.click(screen.getByText('feature'))
    fireEvent.click(screen.getByText('origin/topic'))
    assert.deepEqual(history, [
      'current',
      { ref: local.ref },
      { ref: remote.ref },
    ])
    assert.deepEqual(checkouts, [])
  })

  it('opens the branch picker only when dragging a commit into the sidebar', t => {
    const { props } = setup()
    const showFoldout = t.mock.fn(async () => {})
    const dispatcher = createMockDispatcher({ showFoldout })
    render(<BranchSidebar {...props} dispatcher={dispatcher} />)
    const filter = screen.getByPlaceholderText('筛选分支')
    fireEvent.mouseEnter(filter)
    assert.equal(showFoldout.mock.callCount(), 0)
    t.mock.method(
      dragAndDropManager,
      'isDragOfTypeInProgress',
      (type: DragType) => type === DragType.Commit
    )
    fireEvent.mouseEnter(filter)
    assert.equal(showFoldout.mock.callCount(), 1)
    assert.deepEqual(showFoldout.mock.calls[0].arguments, [
      { type: FoldoutType.Branch },
    ])
  })

  it('keeps the branch order when the checkout button changes the current branch', async () => {
    const { props, checkouts, history } = setup()
    const { branchesState } = props.repositoryState
    const sidebar = (current: Branch) => (
      <BranchSidebar
        {...props}
        repositoryState={{
          ...props.repositoryState,
          branchesState: {
            ...branchesState,
            historyBranches: [...branchesState.allBranches, tracked],
            tip: { kind: TipState.Valid, branch: current },
          },
        }}
      />
    )
    const view = render(sidebar(local))
    const names = () =>
      Array.from(
        view.container.querySelectorAll('.branch-name'),
        e => e.textContent
      )
    const target = (await screen.findByText(main.name)).closest('.branch-entry')
    assert.ok(target instanceof HTMLElement)
    const before = names()
    assert.deepEqual(before, [local.name, main.name, remote.name, tracked.name])
    fireEvent.click(
      within(target).getByRole('button', { name: '切换到此分支' })
    )
    assert.deepEqual(checkouts, [main])
    assert.deepEqual(history, [])

    view.rerender(sidebar(main))
    assert.deepEqual(names(), before)
    assert.equal(
      view.container.querySelector('.branch-entry.current')?.textContent,
      main.name
    )

    view.rerender(sidebar(branch('new-local')))
    assert.deepEqual(names(), [
      local.name,
      main.name,
      'new-local',
      remote.name,
      tracked.name,
    ])
    assert.equal(
      view.container.querySelector('.branch-entry.current')?.textContent,
      'new-local'
    )
  })

  it('shows tracked remotes without a switch button and isolates the explicit switch button from row clicks', async () => {
    const { props, history, checkouts } = setup()
    const { branchesState } = props.repositoryState
    render(
      <BranchSidebar
        {...props}
        repositoryState={{
          ...props.repositoryState,
          branchesState: {
            ...branchesState,
            historyBranches: [...branchesState.allBranches, tracked],
          },
        }}
      />
    )
    const trackedRow = await screen.findByRole('option', { name: tracked.name })
    assert.equal(within(trackedRow).queryByRole('button'), null)
    assert.equal(
      within(screen.getByRole('option', { name: main.name })).queryByRole(
        'button'
      ),
      null
    )
    fireEvent.click(trackedRow)
    assert.deepEqual(history, [{ ref: tracked.ref }])
    assert.deepEqual(checkouts, [])
    const remoteRow = screen.getByText(remote.name).closest('.branch-entry')
    assert.ok(remoteRow instanceof HTMLElement)
    const button = within(remoteRow).getByRole('button', {
      name: '切换到此分支',
    })
    assert.equal(fireEvent.mouseDown(button), false)
    assert.ok(fireEvent.keyDown(button, { key: 'Enter' }))
    assert.ok(fireEvent.keyDown(button, { key: ' ' }))
    fireEvent.click(button)
    assert.deepEqual(checkouts, [remote])
    assert.deepEqual(history, [{ ref: tracked.ref }])
  })

  it('highlights the visible history scope independently of the checked-out branch', async () => {
    const { props } = setup()
    const view = render(<BranchSidebar {...props} />)
    await screen.findByText(remote.name)
    assert.equal(view.container.querySelector('.viewing'), null)

    function show(formState: IRepositoryState['compareState']['formState']) {
      view.rerender(
        <BranchSidebar
          {...props}
          repositoryState={{
            ...props.repositoryState,
            selectedSection: RepositorySectionTab.History,
            compareState: { ...props.repositoryState.compareState, formState },
          }}
        />
      )
      return view.container.querySelector('.viewing .branch-name')?.textContent
    }
    const kind = HistoryTabMode.History
    assert.equal(show({ kind }), main.name)
    assert.equal(show({ kind, scope: 'all' }), undefined)
    assert.equal(show({ kind, scope: { ref: remote.ref } }), remote.name)
    assert.equal(
      view.container.querySelector('.branch-entry.current')?.textContent,
      main.name
    )
    assert.equal(
      show({
        kind: HistoryTabMode.Compare,
        comparisonBranch: local,
        comparisonMode: ComparisonMode.Ahead,
        aheadBehind: { ahead: 1, behind: 0 },
      }),
      undefined
    )
  })

  it('opens a branch menu and runs only the chosen action on the target branch', async t => {
    const { props, checkouts, history, popups } = setup()
    const menu = mockContextMenu(t)
    render(<BranchSidebar {...props} />)

    const labels = enabledMenuLabels(await menu.open(local))
    assert.ok(labels.includes('查看提交记录'))
    assert.ok(labels.includes('切换到此分支'))
    assert.ok(labels.includes('复制分支名称'))
    assert.ok(labels.includes('重命名'))
    assert.ok(labels.includes('删除'))
    assert.deepEqual([history, checkouts, popups], [[], [], []])

    await menu.open(local, '查看提交记录')
    await waitFor(() => assert.deepEqual(history, [{ ref: local.ref }]))
    assert.deepEqual(checkouts, [])

    await menu.open(local, '复制分支名称')
    await waitFor(() => assert.deepEqual(menu.clipboard, [local.name]))

    await menu.open(local, '切换到此分支')
    await waitFor(() => assert.deepEqual(checkouts, [local]))
    assert.deepEqual(history, [{ ref: local.ref }])
  })

  for (const target of [local, remote, tracked]) {
    it(`compares, merges and rebases using the selected ref ${target.ref} without checking it out`, async t => {
      const { props, operations, history, checkouts } = setup()
      const menu = mockContextMenu(t)
      const { branchesState } = props.repositoryState
      render(
        <BranchSidebar
          {...props}
          repositoryState={{
            ...props.repositoryState,
            branchesState: {
              ...branchesState,
              historyBranches: [...branchesState.allBranches, tracked],
            },
          }}
        />
      )

      await menu.open(target, '与当前分支比较')
      await menu.open(target, '合并到当前分支')
      await menu.open(target, '压缩合并到当前分支')
      await menu.open(target, '将当前分支变基到此分支')
      await waitFor(() =>
        assert.deepEqual(operations, [
          ['compare', target],
          ['merge', target],
          ['squash', target],
          ['rebase', target],
        ])
      )
      assert.deepEqual([history, checkouts], [[], []])
    })
  }

  it('opens the branch picker instead of targeting the current branch itself', async t => {
    const { props, operations } = setup()
    const menu = mockContextMenu(t)
    render(<BranchSidebar {...props} />)

    const labels = enabledMenuLabels(await menu.open(main))
    assert.ok(!labels.includes('与当前分支比较'))
    assert.ok(!labels.includes('合并到当前分支'))
    assert.ok(!labels.includes('压缩合并到当前分支'))
    assert.ok(!labels.includes('将当前分支变基到此分支'))
    await menu.open(main, '合并其他分支')
    await menu.open(main, '压缩合并其他分支')
    await menu.open(main, '变基当前分支')
    await waitFor(() =>
      assert.deepEqual(operations, [
        ['merge', undefined],
        ['squash', undefined],
        ['rebase', undefined],
      ])
    )
  })

  it('hides branch operations during commits, conflicts and detached HEAD', async t => {
    const { props } = setup()
    const menu = mockContextMenu(t)
    const { branchesState, changesState } = props.repositoryState
    const view = render(<BranchSidebar {...props} />)
    const states: Array<Partial<IRepositoryState>> = [
      { isCommitting: true },
      {
        changesState: {
          ...changesState,
          conflictState: {
            kind: 'merge',
            currentBranch: main.name,
            currentTip: main.tip.sha,
            manualResolutions: new Map(),
          },
        },
      },
      {
        branchesState: {
          ...branchesState,
          tip: { kind: TipState.Detached, currentSha: main.tip.sha },
        },
      },
    ]
    for (const state of states) {
      view.rerender(
        <BranchSidebar
          {...props}
          repositoryState={{ ...props.repositoryState, ...state }}
        />
      )
      const labels = enabledMenuLabels(await menu.open(local))
      assert.ok(labels.includes('查看提交记录'))
      assert.ok(!labels.some(label => /比较|合并|变基/.test(label ?? '')))
    }
  })

  it('opens the existing rename and delete dialogs for the right-clicked branch', async t => {
    const { props, popups, history, checkouts } = setup()
    const menu = mockContextMenu(t)
    render(<BranchSidebar {...props} />)

    assert.ok(
      !enabledMenuLabels(await menu.open(main)).includes('切换到此分支')
    )

    await menu.open(local, '重命名')
    await waitFor(() =>
      assert.deepEqual(popups[0], {
        type: PopupType.RenameBranch,
        repository: props.repository,
        branch: local,
      })
    )

    await menu.open(local, '删除')
    await waitFor(() =>
      assert.deepEqual(popups[1], {
        type: PopupType.DeleteBranch,
        repository: props.repository,
        branch: local,
        existsOnRemote: true,
      })
    )

    const remoteMenu = await menu.open(remote, '删除')
    assert.ok(!enabledMenuLabels(remoteMenu).includes('重命名'))
    await waitFor(() =>
      assert.deepEqual(popups[2], {
        type: PopupType.DeleteRemoteBranch,
        repository: props.repository,
        branch: remote,
      })
    )
    assert.deepEqual([history, checkouts], [[], []])
  })

  it('filters the list and clears the filter on repository switch', async () => {
    const { props, history, checkouts } = setup()
    const view = render(<BranchSidebar {...props} />)
    await screen.findByText('main')
    const filter = screen.getByPlaceholderText('筛选分支')

    fireEvent.change(filter, { target: { value: 'feature' } })
    assert.equal(screen.queryByText('远程分支'), null)
    fireEvent.keyDown(filter, { key: 'Enter' })
    assert.deepEqual(history, [{ ref: local.ref }])
    assert.deepEqual(checkouts, [])

    fireEvent.change(filter, { target: { value: 'new-topic' } })
    assert.ok(screen.getByText('未找到匹配的分支'))

    const other = new Repository('/other', 2, null, false)
    view.rerender(<BranchSidebar {...props} repository={other} />)
    assert.ok(await screen.findByText('main'))
    assert.ok(screen.getByDisplayValue(''))
  })

  it('keeps the list and read-only menu actions available during checkout', async t => {
    const { props, history, checkouts } = setup()
    const menu = mockContextMenu(t)
    render(
      <BranchSidebar
        {...props}
        repositoryState={{
          ...props.repositoryState,
          checkoutProgress: {
            kind: 'checkout',
            target: 'feature',
            value: 0.3,
            description: '',
          },
        }}
      />
    )
    fireEvent.click(await screen.findByText('origin/topic'))
    assert.deepEqual(history, [{ ref: remote.ref }])
    assert.deepEqual(checkouts, [])
    assert.equal(screen.queryByRole('button', { name: '切换到此分支' }), null)
    const labels = enabledMenuLabels(await menu.open(local))
    assert.deepEqual(new Set(labels), new Set(['查看提交记录', '复制分支名称']))
    assert.deepEqual(history, [{ ref: remote.ref }])
    assert.deepEqual(checkouts, [])
  })
})

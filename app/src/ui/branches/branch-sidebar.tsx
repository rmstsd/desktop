import { Flex, Typography } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import * as React from 'react'
import classNames from 'classnames'
import {
  FoldoutType,
  HistoryScope,
  HistoryTabMode,
  IConstrainedValue,
  IRepositoryState,
  RepositorySectionTab,
} from '../../lib/app-state'
import { dragAndDropManager } from '../../lib/drag-and-drop-manager'
import {
  areBranchActionsLocked,
  getBranchAfterDeletion,
} from '../../lib/branch'
import { IMatches } from '../../lib/fuzzy-find'
import { isRepositoryAffectedByAssistedCommit } from '../../lib/git/repository-operation'
import { showContextualMenu } from '../../lib/menu-item'
import { Branch, BranchType } from '../../models/branch'
import { DragType } from '../../models/drag-drop'
import { PopupType } from '../../models/popup'
import { Repository } from '../../models/repository'
import { TipState } from '../../models/tip'
import { Dispatcher } from '../dispatcher'
import { FileTreeDirectory, toggleDirectory } from '../lib/file-tree'
import { HighlightText } from '../lib/highlight-text'
import { SectionFilterList } from '../lib/section-filter-list'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'
import { Resizable } from '../resizable'
import { IBranchListItem } from './group-branches'
import {
  RemoteDialog,
  type RemoteDialogState,
  showRemoteMenu,
} from './remote-menu'
import {
  confirmBranchDeletion,
  generateBranchContextMenuItems,
} from './branch-list-item-context-menu'

interface IBranchSidebarProps {
  readonly onShowHistory?: () => void
  readonly workspaceNavigation?: React.ReactNode
  readonly repository: Repository
  readonly repositoryState: IRepositoryState
  readonly dispatcher: Dispatcher
  readonly width: IConstrainedValue
}

function groupByLocation(branches: ReadonlyArray<Branch>, current?: Branch) {
  const local = new Array<IBranchListItem>()
  const remote = new Array<IBranchListItem>()

  for (const branch of branches) {
    if (branch.isDesktopForkRemoteBranch) {
      continue
    }

    const items = branch.type === BranchType.Local ? local : remote
    items.push({ id: branch.ref, branch, text: [branch.name] })
  }

  // A newly checked-out branch may be missing until the next refresh.
  if (current && !local.some(item => item.id === current.ref)) {
    local.push({ id: current.ref, branch: current, text: [current.name] })
  }

  return [
    { identifier: BranchType.Local, items: local },
    { identifier: BranchType.Remote, items: remote },
  ]
}

// The checkout list omits remotes already tracked by local branches. Only
// follow a tracking relationship if it identifies one unambiguous target.
function getCheckoutTargets(branches: ReadonlyArray<Branch>) {
  const targets = new Map(branches.map(branch => [branch.ref, branch]))
  const trackers = new Map<string, Branch | null>()
  for (const branch of branches) {
    if (branch.type !== BranchType.Local || !branch.upstream) {
      continue
    }
    const ref = `refs/remotes/${branch.upstream}`
    trackers.set(ref, trackers.has(ref) ? null : branch)
  }
  for (const [ref, tracker] of trackers) {
    if (tracker && !targets.has(ref)) {
      targets.set(ref, tracker)
    }
  }
  return targets
}

const allExpanded: Readonly<Record<BranchType, ReadonlySet<string>>> = {
  [BranchType.Local]: new Set(),
  [BranchType.Remote]: new Set(),
}

// Reserve the disclosure arrow's width so sibling labels line up.
function branchIndent(depth: number, leaf: boolean) {
  const start = token.paddingXXS + (leaf ? token.size + token.marginXXS : 0)
  return `calc(${start}px + min(${depth * token.paddingSM}px, ${depth * 6}%, 24%))`
}

function BranchName({ name, matches }: { name: string; matches: IMatches }) {
  const start = name.lastIndexOf('/') + 1
  const leaf = name.slice(start)
  // Keep issue and version numbers distinguishable when the label is clipped.
  const suffix = leaf.match(/\d{1,4}$/)?.[0] ?? ''
  const split = name.length - suffix.length
  const segment = (text: string, offset: number) => {
    if (matches.title.length === 0) {
      return text
    }
    return (
      <HighlightText
        text={text}
        highlight={matches.title.map(i => i - offset)}
      />
    )
  }

  return (
    <Typography.Text
      className="branch-name"
      title={name}
      style={{
        display: 'flex',
        minWidth: 0,
        color: 'inherit',
        fontWeight: 'inherit',
      }}
    >
      <span
        className="branch-name-label"
        style={{
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {segment(name.slice(start, split), start)}
      </span>
      {suffix && (
        <span className="branch-name-number" style={{ flex: 'none' }}>
          {segment(suffix, split)}
        </span>
      )}
    </Typography.Text>
  )
}

/** Persistent branch navigation alongside the changes and history views. */
export function BranchSidebar({
  repository,
  repositoryState,
  dispatcher,
  width,
  workspaceNavigation,
  onShowHistory,
}: IBranchSidebarProps) {
  const onResize = React.useCallback(
    (value: number) => dispatcher.setBranchSidebarWidth(value),
    [dispatcher]
  )
  const onReset = React.useCallback(
    () => dispatcher.resetBranchSidebarWidth(),
    [dispatcher]
  )
  if (width.max === 0) {
    return null
  }

  const { branchesState } = repositoryState
  const { tip, allBranches, historyBranches } = branchesState
  const { formState } = repositoryState.compareState
  const scope =
    repositoryState.selectedSection === RepositorySectionTab.History &&
    formState.kind === HistoryTabMode.History
      ? (formState.scope ?? 'current')
      : undefined
  const locked = areBranchActionsLocked(repository, repositoryState)

  return (
    <Resizable
      className="branch-sidebar"
      width={width.value}
      minimumWidth={width.min}
      maximumWidth={width.max}
      description="分支侧栏"
      onResize={onResize}
      onReset={onReset}
    >
      {workspaceNavigation}
      <Flex
        className="branch-sidebar-heading"
        align="center"
        gap={token.marginXXS}
        style={{
          flex: 'none',
          height: token.controlHeightSM,
          paddingInline: token.paddingSM,
        }}
      >
        <Octicon symbol={octicons.gitBranch} />
        <Typography.Text strong={true}>分支</Typography.Text>
      </Flex>
      <SidebarList
        onShowHistory={onShowHistory}
        key={repository.path}
        repository={repository}
        dispatcher={dispatcher}
        branches={historyBranches ?? allBranches}
        checkoutBranches={allBranches}
        canDeleteCurrent={getBranchAfterDeletion(repositoryState) !== undefined}
        scope={scope}
        current={tip.kind === TipState.Valid ? tip.branch : undefined}
        unborn={tip.kind === TipState.Unborn ? tip.ref : undefined}
        locked={locked}
      />
    </Resizable>
  )
}

interface ISidebarListProps
  extends Pick<IBranchSidebarProps, 'repository' | 'dispatcher'> {
  readonly onShowHistory?: () => void
  readonly branches: ReadonlyArray<Branch>
  readonly checkoutBranches: ReadonlyArray<Branch>
  readonly canDeleteCurrent: boolean
  readonly scope?: HistoryScope
  readonly current?: Branch
  readonly unborn?: string
  readonly locked: boolean
}

// Keep unrelated repository updates, such as typing a commit summary, from
// rebuilding the filtered rows on every keystroke.
const SidebarList = React.memo(function SidebarList({
  repository,
  dispatcher,
  branches,
  checkoutBranches,
  canDeleteCurrent,
  scope,
  current,
  unborn,
  onShowHistory,
  locked,
}: ISidebarListProps) {
  const [filter, setFilter] = React.useState('')
  const [remoteDialog, setRemoteDialog] = React.useState<RemoteDialogState>()
  const [collapsed, setCollapsed] = React.useState(allExpanded)
  const [filteredCollapsed, setFilteredCollapsed] = React.useState(allExpanded)
  const [contextMenuBranch, setContextMenuBranch] = React.useState<{
    readonly ref: string
    readonly id: number
  } | null>(null)
  const contextMenuSequence = React.useRef(0)
  const onFilterChanged = (text: string) => {
    setFilter(text)
    // Reveal every match without losing the unfiltered tree's folded paths.
    setFilteredCollapsed(allExpanded)
  }
  const onToggleDirectory = (type: BranchType, path: string) => {
    const update = filter ? setFilteredCollapsed : setCollapsed
    update(previous => ({
      ...previous,
      [type]: toggleDirectory(previous[type], path),
    }))
  }
  const checkingOut = React.useRef(false)
  const onRemoteContextMenu = (name: string, event: React.MouseEvent) => {
    event.preventDefault()
    event.stopPropagation()
    const id = ++contextMenuSequence.current
    setContextMenuBranch({ ref: `refs/remotes/${name}`, id })
    showRemoteMenu(
      event,
      repository,
      dispatcher,
      name,
      locked ||
        checkingOut.current ||
        isRepositoryAffectedByAssistedCommit(repository.path),
      setRemoteDialog
    ).then(() => {
      setContextMenuBranch(previous => (previous?.id === id ? null : previous))
    })
  }
  const groups = React.useMemo(
    () => groupByLocation(branches, current),
    [branches, current]
  )
  const checkoutByRef = React.useMemo(
    () => getCheckoutTargets(checkoutBranches),
    [checkoutBranches]
  )

  const showHistory = React.useCallback(
    ({ branch }: IBranchListItem) => {
      onShowHistory?.()
      return dispatcher.showBranchHistory(
        repository,
        branch.ref === current?.ref ? 'current' : { ref: branch.ref }
      )
    },
    [current, dispatcher, repository, onShowHistory]
  )

  const checkout = React.useCallback(
    async (item: IBranchListItem) => {
      const branch = checkoutByRef.get(item.branch.ref)
      if (
        !branch ||
        locked ||
        checkingOut.current ||
        branch.ref === current?.ref
      ) {
        return
      }
      checkingOut.current = true
      try {
        await dispatcher.checkoutBranch(repository, branch)
      } catch (error) {
        await dispatcher.postError(error)
      } finally {
        checkingOut.current = false
      }
    },
    [locked, current, dispatcher, repository, checkoutByRef]
  )

  const onBranchContextMenu = React.useCallback(
    (item: IBranchListItem, event: React.MouseEvent<HTMLDivElement>) => {
      event.preventDefault()
      event.stopPropagation()

      const { branch } = item
      const canMutate =
        !locked &&
        !checkingOut.current &&
        !isRepositoryAffectedByAssistedCommit(repository.path)
      const checkoutTarget = checkoutByRef.get(branch.ref)
      const canCheckout =
        canMutate && checkoutTarget && checkoutTarget.ref !== current?.ref
      const isCurrent = branch.ref === current?.ref
      const url = repository.gitHubRepository?.htmlURL
      const upstream = branch.upstreamWithoutRemote

      const contextMenuId = ++contextMenuSequence.current
      setContextMenuBranch({ ref: branch.ref, id: contextMenuId })
      const menu = showContextualMenu(
        generateBranchContextMenuItems({
          branch,
          checkoutTarget,
          operations:
            canMutate && current
              ? {
                  currentBranch: current,
                  canDeleteCurrent,
                  repository,
                  dispatcher,
                }
              : undefined,
          onShowHistory: () => showHistory(item),
          onCheckoutBranch: canCheckout ? () => checkout(item) : undefined,
          onViewBranchOnGitHub:
            isCurrent && url && upstream
              ? () =>
                  dispatcher.openInBrowser(
                    `${url}/tree/${encodeURIComponent(upstream)}`
                  )
              : undefined,
          onRenameBranch:
            canMutate && branch.type === BranchType.Local
              ? () => {
                  dispatcher.showPopup({
                    type: PopupType.RenameBranch,
                    repository,
                    branch,
                  })
                }
              : undefined,
          onCheckoutInNewWorktree:
            canCheckout && checkoutTarget.ref === branch.ref
              ? () => {
                  dispatcher.showPopup({
                    type: PopupType.AddWorktree,
                    repository,
                    initialBranch: branch,
                    initialWorktreeName: `${repository.name}-${branch.nameWithoutRemote}`,
                  })
                }
              : undefined,
          onDeleteBranch: canMutate
            ? () => confirmBranchDeletion(dispatcher, repository, branch)
            : undefined,
        }),
        event
      )
      menu.then(() => {
        setContextMenuBranch(previous =>
          previous?.id === contextMenuId ? null : previous
        )
      })
      return menu
    },
    [
      canDeleteCurrent,
      checkout,
      checkoutByRef,
      current,
      dispatcher,
      locked,
      repository,
      showHistory,
      contextMenuSequence,
    ]
  )

  const onBranchListEnter = React.useCallback(() => {
    if (!locked && dragAndDropManager.isDragOfTypeInProgress(DragType.Commit)) {
      dispatcher.showFoldout({ type: FoldoutType.Branch })
    }
  }, [dispatcher, locked])

  const renderBranch = React.useCallback(
    ({ branch }: IBranchListItem, matches: IMatches, depth = 0) => {
      const active = branch.ref === current?.ref
      const viewing =
        scope === 'current'
          ? active
          : typeof scope === 'object' && scope.ref === branch.ref
      return (
        <div
          className={classNames('branch-entry', {
            current: active,
            viewing,
            'context-menu-open': contextMenuBranch?.ref === branch.ref,
          })}
          style={{
            marginInlineStart: token.marginXXS,
            marginInlineEnd: token.marginXS,
            paddingInlineStart: branchIndent(depth, true),
            paddingInlineEnd: token.paddingXXS,
            gap: token.marginXXS,
            boxShadow:
              contextMenuBranch?.ref === branch.ref
                ? `inset 0 0 0 2px ${token.colorPrimary}`
                : undefined,
          }}
        >
          <Octicon symbol={octicons.gitBranch} height={token.size} />
          <BranchName name={branch.name} matches={matches} />
          {active && (
            <Flex
              className="branch-current-marker"
              align="center"
              style={{ paddingInline: 0, gap: token.marginXXS / 2 }}
              title="当前检出的分支"
            >
              <Octicon symbol={octicons.check} height={token.fontSize} />
              当前
            </Flex>
          )}
        </div>
      )
    },
    [contextMenuBranch, current, scope]
  )

  const renderEmpty = React.useCallback(
    () => (
      <Typography.Text className="branch-empty" type="secondary">
        {filter
          ? '未找到匹配的分支'
          : unborn
            ? `${unborn} 尚无提交`
            : '暂无分支'}
      </Typography.Text>
    ),
    [filter, unborn]
  )

  return (
    <div className="branch-sidebar-list" onMouseEnter={onBranchListEnter}>
      <SectionFilterList<IBranchListItem, BranchType>
        autoFocus={false}
        placeholderText="筛选分支"
        filterText={filter}
        onFilterTextChanged={onFilterChanged}
        rowHeight={token.controlHeight}
        groups={groups}
        tree={{
          getPath: item => item.branch.name,
          getCollapsed: type => (filter ? filteredCollapsed : collapsed)[type],
          renderDirectory: (row, type) => {
            const remote = type === BranchType.Remote && row.depth === 0
            return (
              <FileTreeDirectory
                className="branch-tree-directory"
                icon={
                  remote ? (
                    <Octicon symbol={octicons.cloud} height={token.size} />
                  ) : null
                }
                row={row}
                highlight={row.highlight}
                onToggle={path => onToggleDirectory(type, path)}
                onContextMenu={
                  remote
                    ? event => onRemoteContextMenu(row.path, event)
                    : undefined
                }
                style={{
                  boxShadow:
                    remote &&
                    contextMenuBranch?.ref === `refs/remotes/${row.path}`
                      ? `inset 0 0 0 ${token.lineWidthBold}px ${token.colorPrimary}`
                      : undefined,
                  flex: 1,
                  minWidth: 0,
                  height: '100%',
                  marginInlineStart: token.marginXXS,
                  marginInlineEnd: token.marginXS,
                  paddingLeft: branchIndent(row.depth, false),
                  paddingInlineEnd: token.paddingXS,
                  justifyContent: 'flex-start',
                  gap: token.marginXXS,
                  border: 0,
                }}
              />
            )
          },
        }}
        selectedItem={null}
        renderGroupHeader={renderGroupHeader}
        renderItem={renderBranch}
        renderNoItems={renderEmpty}
        onItemClick={showHistory}
        onItemDoubleClick={checkout}
        onItemContextMenu={onBranchContextMenu}
        invalidationProps={{ current, scope, contextMenuBranch, locked }}
      />
      {remoteDialog && (
        <RemoteDialog
          state={remoteDialog}
          repository={repository}
          dispatcher={dispatcher}
          locked={locked}
          close={() => setRemoteDialog(undefined)}
        />
      )}
    </div>
  )
})

function renderGroupHeader(type: BranchType) {
  const local = type === BranchType.Local
  return (
    <Flex
      className="filter-list-group-header branch-sidebar-group-heading"
      align="center"
      gap={token.marginXXS}
    >
      <Octicon
        symbol={local ? octicons.deviceDesktop : octicons.cloud}
        height={token.size}
      />
      {local ? '本地分支' : '远程分支'}
    </Flex>
  )
}

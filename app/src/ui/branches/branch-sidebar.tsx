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
  areBranchActionsLocked,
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

const allExpanded: Readonly<Record<BranchType, ReadonlySet<string>>> = {
  [BranchType.Local]: new Set(),
  [BranchType.Remote]: new Set(),
}

// Align the branch icon with a sibling folder, leaving room for long names
// when the sidebar is narrow or the branch is deeply nested.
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
          height: token.controlHeight + token.paddingXXS,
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
        scope={scope}
        current={tip.kind === TipState.Valid ? tip.branch : undefined}
        unborn={tip.kind === TipState.Unborn ? tip.ref : undefined}
        locked={locked}
      />
    </Resizable>
  )
}

interface ISidebarListProps extends Pick<
  IBranchSidebarProps,
  'repository' | 'dispatcher'
> {
  readonly onShowHistory?: () => void
  readonly branches: ReadonlyArray<Branch>
  readonly checkoutBranches: ReadonlyArray<Branch>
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
  scope,
  current,
  unborn,
  onShowHistory,
  locked,
}: ISidebarListProps) {
  const [filter, setFilter] = React.useState('')
  const [collapsed, setCollapsed] = React.useState(allExpanded)
  const [filteredCollapsed, setFilteredCollapsed] = React.useState(allExpanded)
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
  const groups = React.useMemo(
    () => groupByLocation(branches, current),
    [branches, current]
  )
  // The checkout list omits remotes already tracked by local branches.
  const checkoutByRef = React.useMemo(
    () => new Map(checkoutBranches.map(branch => [branch.ref, branch])),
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
      const canCheckout = canMutate && checkoutByRef.has(branch.ref)
      const isCurrent = branch.ref === current?.ref
      const url = repository.gitHubRepository?.htmlURL
      const upstream = branch.upstreamWithoutRemote

      return showContextualMenu(
        generateBranchContextMenuItems({
          branch,
          operations:
            canMutate && current
              ? { currentBranch: current, repository, dispatcher }
              : undefined,
          onShowHistory: () => showHistory(item),
          onCheckoutBranch:
            canCheckout && !isCurrent ? () => checkout(item) : undefined,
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
          onCheckoutInNewWorktree: canCheckout
            ? () => {
                dispatcher.showPopup({
                  type: PopupType.AddWorktree,
                  repository,
                  initialBranchName: branch.name,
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
    },
    [
      checkout,
      checkoutByRef,
      current,
      dispatcher,
      locked,
      repository,
      showHistory,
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
          className={classNames('branch-entry', { current: active, viewing })}
          style={{
            marginInlineStart: token.marginXXS,
            marginInlineEnd: token.marginXS,
            paddingInlineStart: branchIndent(depth, true),
            paddingInlineEnd: token.paddingXXS,
            gap: token.marginXXS,
            color: active || viewing ? token.colorPrimary : token.colorText,
            fontWeight: active ? token.fontWeightStrong : undefined,
            background: active || viewing ? token.colorPrimaryBg : undefined,
            borderRadius: token.borderRadius,
          }}
        >
          <Octicon symbol={octicons.gitBranch} height={token.size} />
          <BranchName name={branch.name} matches={matches} />
          {active && (
            <span style={{ marginLeft: 'auto', display: 'flex' }}>
              <Octicon symbol={octicons.check} />
            </span>
          )}
        </div>
      )
    },
    [current, scope]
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
          renderDirectory: (row, type) => (
            <FileTreeDirectory
              className="branch-tree-directory"
              row={row}
              highlight={row.highlight}
              onToggle={path => onToggleDirectory(type, path)}
              style={{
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
          ),
        }}
        selectedItem={null}
        renderGroupHeader={renderGroupHeader}
        renderItem={renderBranch}
        renderNoItems={renderEmpty}
        onItemClick={showHistory}
        onItemDoubleClick={checkout}
        onItemContextMenu={onBranchContextMenu}
        invalidationProps={{ current, scope }}
      />
    </div>
  )
})

function renderGroupHeader(type: BranchType) {
  return (
    <div className="filter-list-group-header branch-sidebar-group-heading">
      {type === BranchType.Local ? '本地分支' : '远程分支'}
    </div>
  )
}

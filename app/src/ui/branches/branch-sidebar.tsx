import { Button, Flex, Typography } from 'antd'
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
    { identifier: '本地分支', items: local },
    { identifier: '远程分支', items: remote },
  ]
}

/** Persistent branch navigation alongside the changes and history views. */
export function BranchSidebar({
  repository,
  repositoryState,
  dispatcher,
  width,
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
      <Flex
        align="center"
        gap={token.marginXS}
        style={{
          flex: 'none',
          height: token.controlHeight + token.paddingSM,
          paddingInline: token.paddingSM,
        }}
      >
        <Octicon symbol={octicons.gitBranch} />
        <Typography.Text strong={true}>分支</Typography.Text>
      </Flex>
      <SidebarList
        key={repository.path}
        repository={repository}
        dispatcher={dispatcher}
        branches={historyBranches ?? allBranches}
        checkoutBranches={allBranches}
        scope={scope}
        current={tip.kind === TipState.Valid ? tip.branch : undefined}
        hasPullRequest={branchesState.currentPullRequest != null}
        unborn={tip.kind === TipState.Unborn ? tip.ref : undefined}
        locked={locked}
      />
    </Resizable>
  )
}

interface ISidebarListProps
  extends Pick<IBranchSidebarProps, 'repository' | 'dispatcher'> {
  readonly branches: ReadonlyArray<Branch>
  readonly checkoutBranches: ReadonlyArray<Branch>
  readonly scope?: HistoryScope
  readonly current?: Branch
  readonly hasPullRequest: boolean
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
  hasPullRequest,
  unborn,
  locked,
}: ISidebarListProps) {
  const [filter, setFilter] = React.useState('')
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
    ({ branch }: IBranchListItem) =>
      dispatcher.showBranchHistory(
        repository,
        branch.ref === current?.ref ? 'current' : { ref: branch.ref }
      ),
    [current, dispatcher, repository]
  )

  const checkout = React.useCallback(
    async (ref: string) => {
      const branch = checkoutByRef.get(ref)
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

  const onCheckoutClick = React.useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      event.stopPropagation()
      checkout(event.currentTarget.value)
    },
    [checkout]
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
            canCheckout && !isCurrent ? () => checkout(branch.ref) : undefined,
          onViewBranchOnGitHub:
            isCurrent && url && upstream
              ? () =>
                  dispatcher.openInBrowser(
                    `${url}/tree/${encodeURIComponent(upstream)}`
                  )
              : undefined,
          onViewPullRequestOnGitHub:
            isCurrent && hasPullRequest
              ? () => dispatcher.showPullRequest(repository)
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
        })
      )
    },
    [
      checkout,
      checkoutByRef,
      current,
      dispatcher,
      hasPullRequest,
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
    ({ branch }: IBranchListItem, matches: IMatches) => {
      const active = branch.ref === current?.ref
      const viewing =
        scope === 'current'
          ? active
          : typeof scope === 'object' && scope.ref === branch.ref
      return (
        <div
          className={classNames('branch-entry', { current: active, viewing })}
          style={{
            marginInline: token.marginXS,
            paddingInline: token.paddingXS,
            gap: token.marginXS,
            color: active || viewing ? token.colorPrimary : token.colorText,
            fontWeight: active ? token.fontWeightStrong : undefined,
            background: active || viewing ? token.colorPrimaryBg : undefined,
            borderRadius: token.borderRadius,
          }}
        >
          <Octicon symbol={octicons.gitBranch} height={token.fontSizeLG} />
          <Typography.Text
            className="branch-name"
            ellipsis={{ tooltip: { title: branch.name, mouseEnterDelay: 0.4 } }}
            style={{ minWidth: 0, color: 'inherit', fontWeight: 'inherit' }}
          >
            <HighlightText text={branch.name} highlight={matches.title} />
          </Typography.Text>
          {active && (
            <span style={{ marginLeft: 'auto', display: 'flex' }}>
              <Octicon symbol={octicons.check} />
            </span>
          )}
          {!locked && !active && checkoutByRef.has(branch.ref) && (
            <Button
              type="text"
              size="small"
              value={branch.ref}
              title="切换到此分支"
              onMouseDown={stopRowSelection}
              onKeyDown={onCheckoutKeyDown}
              style={{ marginLeft: 'auto', paddingInline: token.paddingXXS }}
              onClick={onCheckoutClick}
            >
              <Octicon symbol={octicons.arrowSwitch} />
              <span className="sr-only">切换到此分支</span>
            </Button>
          )}
        </div>
      )
    },
    [current, scope, locked, checkoutByRef, onCheckoutClick]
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
      <SectionFilterList<IBranchListItem>
        autoFocus={false}
        placeholderText="筛选分支"
        filterText={filter}
        onFilterTextChanged={setFilter}
        rowHeight={30}
        groups={groups}
        selectedItem={null}
        renderGroupHeader={renderGroupHeader}
        renderItem={renderBranch}
        renderNoItems={renderEmpty}
        onItemClick={showHistory}
        onItemContextMenu={onBranchContextMenu}
        invalidationProps={{ current, scope, locked }}
      />
    </div>
  )
})

function stopRowSelection(event: React.MouseEvent) {
  event.preventDefault()
  event.stopPropagation()
}

function onCheckoutKeyDown(event: React.KeyboardEvent) {
  if (event.key === 'Enter' || event.key === ' ') {
    event.stopPropagation()
  }
}

function renderGroupHeader(label: string) {
  return <div className="filter-list-group-header">{label}</div>
}

import { Button, Dropdown, Segmented, Typography } from 'antd'
import type { MenuProps } from 'antd'
import * as React from 'react'

import { Commit, CommitOneLine, ICommitContext } from '../../models/commit'
import {
  HistoryTabMode,
  ICompareState,
  ICompareBranch,
  ComparisonMode,
  IDisplayHistory,
} from '../../lib/app-state'
import { CommitList } from './commit-list'
import { HistorySearch } from './history-search'
import type { IHistorySearchQuery } from '../../lib/git/history-search'
import { Repository } from '../../models/repository'
import { Branch } from '../../models/branch'
import { defaultErrorHandler, Dispatcher } from '../dispatcher'
import { ThrottledScheduler } from '../lib/throttled-scheduler'

import { MergeCallToActionWithConflicts } from './merge-call-to-action-with-conflicts'
import { AheadBehindStore } from '../../lib/stores/ahead-behind-store'
import { DragType } from '../../models/drag-drop'
import { PopupType } from '../../models/popup'
import { getUniqueCoauthorsAsAuthors } from '../../lib/unique-coauthors-as-authors'
import { getSquashedCommitDescription } from '../../lib/squash/squashed-commit-description'
import { doMergeCommitsExistAfterCommit } from '../../lib/git'
import { KeyboardInsertionData } from '../lib/list'
import { Account } from '../../models/account'
import { formatNumber } from '../../lib/format-number'
import { desktopToken as token } from '../lib/antd-theme'
import { Octicon, chevronDown, gitBranch } from '../octicons'

interface ICompareSidebarProps {
  readonly repository: Repository
  readonly compact: boolean
  readonly isLocalRepository: boolean
  readonly compareState: ICompareState
  readonly commitLookup: Map<string, Commit>
  readonly localCommitSHAs: ReadonlyArray<string>
  readonly askForConfirmationOnCheckoutCommit: boolean
  readonly dispatcher: Dispatcher
  readonly currentBranch: Branch | null
  readonly historyBranches: ReadonlyArray<Branch>
  readonly selectedCommitShas: ReadonlyArray<string>
  readonly onRevertCommit: (commit: Commit) => void
  readonly onAmendCommit: (commit: Commit, isLocalCommit: boolean) => void
  readonly onViewCommitOnGitHub: (sha: string) => void
  readonly onCompareListScrolled: (scrollTop: number) => void
  readonly onCherryPick: (
    repository: Repository,
    commits: ReadonlyArray<CommitOneLine>
  ) => void
  readonly compareListScrollTop?: number
  readonly localTags: Map<string, string> | null
  readonly tagsToPush: ReadonlyArray<string> | null
  readonly aheadBehindStore: AheadBehindStore
  readonly isMultiCommitOperationInProgress?: boolean
  /** Whether assisted execution or retained recovery locks this repository. */
  readonly isAssistedCommitRepositoryLocked: boolean
  readonly shasToHighlight: ReadonlyArray<string>
  readonly accounts: ReadonlyArray<Account>
}
interface ICompareSidebarState {
  /** Data to be reordered via keyboard */
  readonly keyboardReorderData?: KeyboardInsertionData
}

/** If we're within this many rows from the bottom, load the next history batch. */
const CloseToBottomThreshold = 10

export class CompareSidebar extends React.Component<
  ICompareSidebarProps,
  ICompareSidebarState
> {
  private readonly loadChangedFilesScheduler = new ThrottledScheduler(200)
  private commitListRef = React.createRef<CommitList>()
  private loadingMoreCommitsPromise: Promise<void> | null = null

  public constructor(props: ICompareSidebarProps) {
    super(props)

    this.state = {}
  }
  public componentWillReceiveProps(nextProps: ICompareSidebarProps) {
    if (
      historyKey(nextProps) !== historyKey(this.props) ||
      nextProps.compareState.search !== this.props.compareState.search
    ) {
      this.setState({ keyboardReorderData: undefined })
      this.loadingMoreCommitsPromise = null
      this.loadChangedFilesScheduler.clear()
    }
  }

  public focusHistory() {
    this.commitListRef.current?.focus()
  }

  public componentWillMount() {
    this.props.dispatcher.initializeCompare(this.props.repository)
  }

  public componentWillUnmount() {
    this.loadChangedFilesScheduler.clear()

    // by hiding the branch list here when the component is torn down
    // we ensure any ahead/behind computation work is discarded
    this.props.dispatcher.updateCompareForm(this.props.repository, {
      showBranchList: false,
    })
  }

  public render() {
    return (
      <div
        id="compare-view"
        className="history-compare-panel"
        role="tabpanel"
        aria-labelledby="history-tab"
      >
        <HistorySearch
          key={historyKey(this.props)}
          compact={this.props.compact}
          result={this.props.compareState.search}
          selectedSHA={this.props.selectedCommitShas[0]}
          scopeControl={this.renderHistoryScopeControl()}
          onSearch={this.onSearch}
          onSelect={this.onSelectMatch}
        />

        {this.renderCommits()}
      </div>
    )
  }

  private renderHistoryScopeControl(): React.JSX.Element | undefined {
    const { formState } = this.props.compareState
    if (formState.kind !== HistoryTabMode.History) {
      return undefined
    }

    const scope = formState.scope ?? 'current'
    const isAllBranches = scope === 'all'
    const selectedBranch =
      typeof scope === 'object'
        ? this.props.historyBranches.find(branch => branch.ref === scope.ref)
        : undefined
    const label = isAllBranches
      ? '所有分支'
      : scope === 'current'
        ? '当前分支'
        : (selectedBranch?.name ?? '分支历史')
    const menu: MenuProps = {
      selectable: true,
      selectedKeys: isAllBranches
        ? ['all']
        : scope === 'current'
          ? ['current']
          : [],
      items: [
        { key: 'current', label: '当前分支' },
        { key: 'all', label: '所有分支' },
      ],
      onClick: ({ key }) => {
        if (key === 'current' || key === 'all') {
          this.loadChangedFilesScheduler.clear()
          this.props.dispatcher.showBranchHistory(
            this.props.repository,
            key === 'all' ? 'all' : 'current'
          )
        }
      },
    }

    return (
      <Dropdown menu={menu} trigger={['click']} placement="bottomLeft">
        <Button
          size="small"
          title={selectedBranch?.name ?? label}
          style={{ gap: token.marginXXS }}
        >
          <Octicon symbol={gitBranch} height={token.fontSize} />
          {label}
          <Octicon symbol={chevronDown} height={token.fontSizeSM} />
        </Button>
      </Dropdown>
    )
  }

  private onSearch = (
    query: IHistorySearchQuery | undefined,
    signal: AbortSignal
  ) => {
    this.loadChangedFilesScheduler.clear()
    if (this.state.keyboardReorderData) {
      this.onCancelKeyboardReorder()
    }
    return this.props.dispatcher.searchHistory(
      this.props.repository,
      query,
      signal
    )
  }

  private onSelectMatch = (sha: string) => {
    const commit = this.props.commitLookup.get(sha)
    if (commit) {
      this.onCommitsSelected([commit], true)
    }
  }

  private get isFiltered() {
    const { search } = this.props.compareState
    return (
      search !== undefined &&
      (search.query.allHistory || search.query.onlyMatches)
    )
  }

  private renderCommits() {
    const formState = this.props.compareState.formState
    return (
      <div className="compare-commit-list">
        {formState.kind === HistoryTabMode.History ||
        this.props.compareState.search
          ? this.renderCommitList()
          : this.renderTabBar(formState)}
      </div>
    )
  }

  private renderCommitList() {
    const { formState, commitSHAs, defaultBranch, search } =
      this.props.compareState
    const value = historyValue(formState)
    const isCurrent = value === 'current' && !this.isFiltered

    let emptyListMessage: string | React.JSX.Element
    if (search) {
      emptyListMessage = '未找到匹配提交'
    } else if (formState.kind === HistoryTabMode.History) {
      emptyListMessage = '暂无提交记录'
    } else {
      const currentlyComparedBranchName = formState.comparisonBranch.name

      emptyListMessage =
        formState.comparisonMode === ComparisonMode.Ahead ? (
          <p>
            <Typography.Text code={true}>
              {currentlyComparedBranchName}
            </Typography.Text>{' '}
            已包含当前分支的所有提交
          </p>
        ) : (
          <p>
            当前分支已包含{' '}
            <Typography.Text code={true}>
              {currentlyComparedBranchName}
            </Typography.Text>{' '}
            的所有提交
          </p>
        )
    }

    return (
      <CommitList
        key={`${historyKey(this.props)}:${search ? 'search' : 'history'}`}
        ref={this.commitListRef}
        compact={this.props.compact}
        headSHA={this.props.currentBranch?.tip.sha}
        upstream={
          value === 'current' ? this.props.currentBranch?.upstream : undefined
        }
        gitHubRepository={this.props.repository.gitHubRepository}
        isLocalRepository={this.props.isLocalRepository}
        commitLookup={this.props.commitLookup}
        commitSHAs={commitSHAs}
        branches={this.props.historyBranches}
        mainTip={
          value === 'all'
            ? (defaultBranch ?? this.props.currentBranch)?.tip.sha
            : isCurrent
              ? this.props.currentBranch?.tip.sha
              : undefined
        }
        isComparison={
          this.isFiltered || formState.kind === HistoryTabMode.Compare
        }
        search={search}
        selectedSHAs={this.props.selectedCommitShas}
        shasToHighlight={this.props.shasToHighlight}
        localCommitSHAs={this.props.localCommitSHAs}
        canResetToCommits={isCurrent}
        canUndoCommits={isCurrent}
        canAmendCommits={isCurrent}
        reorderingEnabled={isCurrent}
        onViewCommitOnGitHub={this.props.onViewCommitOnGitHub}
        onUndoCommit={this.onUndoCommit}
        onResetToCommit={this.onResetToCommit}
        onRevertCommit={
          isCurrent ||
          (!this.isFiltered &&
            formState.kind === HistoryTabMode.Compare &&
            formState.comparisonMode === ComparisonMode.Ahead)
            ? this.props.onRevertCommit
            : undefined
        }
        onAmendCommit={this.props.onAmendCommit}
        onCommitsSelected={this.onCommitsSelected}
        onScroll={this.onScroll}
        onCreateBranch={this.onCreateBranch}
        onCheckoutCommit={this.onCheckoutCommit}
        onCreateTag={this.onCreateTag}
        onDeleteTag={this.onDeleteTag}
        onCherryPick={this.onCherryPick}
        onDropCommitInsertion={this.onDropCommitInsertion}
        onKeyboardReorder={this.onKeyboardReorder}
        onCancelKeyboardReorder={this.onCancelKeyboardReorder}
        onSquash={this.onSquash}
        emptyListMessage={emptyListMessage}
        onCompareListScrolled={
          search ? undefined : this.props.onCompareListScrolled
        }
        compareListScrollTop={
          search ? undefined : this.props.compareListScrollTop
        }
        tagsToPush={this.props.tagsToPush ?? []}
        onRenderCommitDragElement={this.onRenderCommitDragElement}
        onRemoveCommitDragElement={this.onRemoveCommitDragElement}
        disableReordering={!isCurrent}
        disableSquashing={!isCurrent}
        isMultiCommitOperationInProgress={
          this.props.isMultiCommitOperationInProgress
        }
        isAssistedCommitRepositoryLocked={
          this.props.isAssistedCommitRepositoryLocked
        }
        keyboardReorderData={this.state.keyboardReorderData}
        accounts={this.props.accounts}
      />
    )
  }

  private onCancelKeyboardReorder = () => {
    this.setState({ keyboardReorderData: undefined })
  }

  private onDropCommitInsertion = async (
    baseCommit: Commit | null,
    commitsToInsert: ReadonlyArray<Commit>,
    lastRetainedCommitRef: string | null
  ) => {
    this.setState({ keyboardReorderData: undefined })

    if (
      await doMergeCommitsExistAfterCommit(
        this.props.repository,
        lastRetainedCommitRef
      )
    ) {
      defaultErrorHandler(
        new Error('无法调整提交顺序。需要重新应用的提交中包含合并提交。'),
        this.props.dispatcher
      )
      return
    }

    return this.props.dispatcher.reorderCommits(
      this.props.repository,
      commitsToInsert,
      baseCommit,
      lastRetainedCommitRef
    )
  }

  private onRenderCommitDragElement = (
    commit: Commit,
    selectedCommits: ReadonlyArray<Commit>
  ) => {
    this.props.dispatcher.setDragElement({
      type: DragType.Commit,
      commit,
      selectedCommits,
      reorderingEnabled:
        !this.isFiltered &&
        historyValue(this.props.compareState.formState) === 'current',
    })
  }

  private onRemoveCommitDragElement = () => {
    this.props.dispatcher.clearDragElement()
  }

  private renderActiveTab(view: ICompareBranch) {
    return (
      <div className="compare-commit-list">
        {this.renderCommitList()}
        {view.comparisonMode === ComparisonMode.Behind
          ? this.renderMergeCallToAction(view)
          : null}
      </div>
    )
  }

  private renderMergeCallToAction(formState: ICompareBranch) {
    if (this.props.currentBranch == null) {
      return null
    }

    return (
      <MergeCallToActionWithConflicts
        key={formState.comparisonBranch.ref}
        repository={this.props.repository}
        dispatcher={this.props.dispatcher}
        mergeStatus={this.props.compareState.mergeStatus}
        currentBranch={this.props.currentBranch}
        comparisonBranch={formState.comparisonBranch}
        commitsBehind={formState.aheadBehind.behind}
      />
    )
  }

  private onTabClicked = (index: number) => {
    const formState = this.props.compareState.formState

    if (formState.kind === HistoryTabMode.History) {
      return
    }

    const comparisonMode =
      index === 0 ? ComparisonMode.Behind : ComparisonMode.Ahead
    const branch = formState.comparisonBranch

    this.props.dispatcher.executeCompare(this.props.repository, {
      kind: HistoryTabMode.Compare,
      branch,
      comparisonMode,
    })
  }

  private renderTabBar(formState: ICompareBranch) {
    const selectedTab =
      formState.comparisonMode === ComparisonMode.Behind ? 0 : 1

    return (
      <div className="compare-content">
        <Segmented
          className="branch-comparison-tabs"
          block={true}
          value={selectedTab}
          onChange={this.onTabClicked}
          options={[
            {
              value: 0,
              title: '',
              label: `落后 (${formatNumber(formState.aheadBehind.behind)})`,
            },
            {
              value: 1,
              title: '',
              label: `领先 (${formatNumber(formState.aheadBehind.ahead)})`,
            },
          ]}
        />
        {this.renderActiveTab(formState)}
      </div>
    )
  }

  private onCommitsSelected = (
    commits: ReadonlyArray<Commit>,
    isContiguous: boolean
  ) => {
    this.props.dispatcher.changeCommitSelection(
      this.props.repository,
      commits.map(c => c.sha),
      isContiguous
    )

    this.loadChangedFilesScheduler.queue(() => {
      this.props.dispatcher.loadChangedFilesForCurrentSelection(
        this.props.repository
      )
    })
  }

  private onScroll = (start: number, end: number) => {
    const compareState = this.props.compareState
    const { formState, search } = compareState
    if (
      search
        ? !search.query.allHistory ||
          compareState.commitSHAs.length >= search.matches.length
        : formState.kind === HistoryTabMode.Compare
    ) {
      return
    }

    const commits = compareState.commitSHAs
    if (commits.length - end <= CloseToBottomThreshold) {
      if (this.loadingMoreCommitsPromise != null) {
        // as this callback fires for any scroll event we need to guard
        // against re-entrant calls to loadCommitBatch
        return
      }

      const request = this.props.dispatcher.loadNextCommitBatch(
        this.props.repository
      )
      this.loadingMoreCommitsPromise = request
      request
        .catch(error => defaultErrorHandler(error, this.props.dispatcher))
        .finally(() => {
          // deferring unsetting this flag to some time _after_ the commits
          // have been appended to prevent eagerly adding more commits due
          // to scroll events (which fire indiscriminately)
          window.setTimeout(
            () => {
              if (this.loadingMoreCommitsPromise === request) {
                this.loadingMoreCommitsPromise = null
              }
            },
            search ? 0 : 500
          )
        })
    }
  }

  private onCreateTag = (targetCommitSha: string) => {
    this.props.dispatcher.showCreateTagDialog(
      this.props.repository,
      targetCommitSha,
      this.props.localTags
    )
  }

  private onUndoCommit = (commit: Commit) => {
    this.props.dispatcher.undoCommit(this.props.repository, commit)
  }

  private onResetToCommit = (commit: Commit) => {
    this.props.dispatcher.resetToCommit(this.props.repository, commit)
  }

  private onCreateBranch = (commit: CommitOneLine) => {
    const { repository, dispatcher } = this.props

    dispatcher.showPopup({
      type: PopupType.CreateBranch,
      repository,
      targetCommit: commit,
    })
  }

  private onCheckoutCommit = (commit: CommitOneLine) => {
    const { repository, dispatcher, askForConfirmationOnCheckoutCommit } =
      this.props
    if (!askForConfirmationOnCheckoutCommit) {
      dispatcher.checkoutCommit(repository, commit)
    } else {
      dispatcher.showPopup({
        type: PopupType.ConfirmCheckoutCommit,
        commit: commit,
        repository,
      })
    }
  }

  private onDeleteTag = (tagName: string) => {
    this.props.dispatcher.showDeleteTagDialog(this.props.repository, tagName)
  }

  private onCherryPick = (commits: ReadonlyArray<CommitOneLine>) => {
    this.props.onCherryPick(this.props.repository, commits)
  }

  private onKeyboardReorder = (toReorder: ReadonlyArray<Commit>) => {
    const { commitSHAs } = this.props.compareState

    this.setState({
      keyboardReorderData: {
        type: DragType.Commit,
        commits: toReorder,
        itemIndices: toReorder.map(c => commitSHAs.indexOf(c.sha)),
      },
    })
  }

  private onSquash = async (
    toSquash: ReadonlyArray<Commit>,
    squashOnto: Commit,
    lastRetainedCommitRef: string | null,
    isInvokedByContextMenu: boolean
  ) => {
    const toSquashSansSquashOnto = toSquash.filter(
      c => c.sha !== squashOnto.sha
    )

    const allCommitsInSquash = [...toSquashSansSquashOnto, squashOnto]
    const coAuthors = getUniqueCoauthorsAsAuthors(allCommitsInSquash)

    const squashedDescription = getSquashedCommitDescription(
      toSquashSansSquashOnto,
      squashOnto
    )

    if (
      await doMergeCommitsExistAfterCommit(
        this.props.repository,
        lastRetainedCommitRef
      )
    ) {
      defaultErrorHandler(
        new Error('无法压缩提交。需要重新应用的提交中包含合并提交。'),
        this.props.dispatcher
      )
      return
    }

    this.props.dispatcher.recordSquashInvoked(isInvokedByContextMenu)

    this.props.dispatcher.showPopup({
      type: PopupType.CommitMessage,
      repository: this.props.repository,
      coAuthors,
      commitMessage: {
        summary: squashOnto.summary,
        description: squashedDescription,
        timestamp: Date.now(),
      },
      dialogTitle: `将 ${allCommitsInSquash.length} 个提交压缩为一个`,
      dialogButtonText: '压缩提交',
      prepopulateCommitSummary: true,
      onSubmitCommitMessage: async (context: ICommitContext) => {
        this.props.dispatcher.closePopup(PopupType.CommitMessage)

        this.props.dispatcher.squash(
          this.props.repository,
          toSquashSansSquashOnto,
          squashOnto,
          lastRetainedCommitRef,
          context
        )
        return true
      },
    })
  }
}

function historyValue(formState: IDisplayHistory | ICompareBranch) {
  if (formState.kind === HistoryTabMode.Compare) {
    return 'compare'
  }
  return typeof formState.scope === 'object'
    ? formState.scope.ref
    : (formState.scope ?? 'current')
}

function historyKey({
  repository,
  compareState,
  currentBranch,
}: ICompareSidebarProps) {
  const { formState } = compareState
  const scope =
    formState.kind === HistoryTabMode.Compare
      ? `compare:${formState.comparisonBranch.ref}:${formState.comparisonMode}`
      : historyValue(formState)
  return `${repository.path}:${currentBranch?.ref}:${scope}`
}

import { Flex, Segmented, Select, Typography } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import { Octicon } from '../octicons'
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
import { Repository } from '../../models/repository'
import { Branch, BranchType } from '../../models/branch'
import { defaultErrorHandler, Dispatcher } from '../dispatcher'
import { ThrottledScheduler } from '../lib/throttled-scheduler'

import * as octicons from '../octicons/octicons.generated'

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

interface ICompareSidebarProps {
  readonly repository: Repository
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
      historyValue(nextProps.compareState.formState) !==
      historyValue(this.props.compareState.formState)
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
    const { formState } = this.props.compareState
    const value = historyValue(formState)

    return (
      <div id="compare-view" role="tabpanel" aria-labelledby="history-tab">
        <Flex
          vertical={true}
          gap={token.marginXS}
          style={{ padding: token.paddingXS, paddingTop: token.paddingXXS }}
        >
          <HistoryScopePicker
            value={value}
            branches={this.props.historyBranches}
            currentBranch={this.props.currentBranch}
            onChange={this.onHistoryScopeChanged}
          />
        </Flex>

        {this.renderCommits()}
      </div>
    )
  }

  private onHistoryScopeChanged = (value: string) => {
    this.props.dispatcher.showBranchHistory(
      this.props.repository,
      value === 'current' || value === 'all' ? value : { ref: value }
    )
  }

  private renderCommits() {
    const formState = this.props.compareState.formState
    return (
      <div className="compare-commit-list">
        {formState.kind === HistoryTabMode.History
          ? this.renderCommitList()
          : this.renderTabBar(formState)}
      </div>
    )
  }

  private renderCommitList() {
    const { formState, commitSHAs, defaultBranch } = this.props.compareState
    const value = historyValue(formState)
    const isCurrent = value === 'current'

    let emptyListMessage: string | React.JSX.Element
    if (formState.kind === HistoryTabMode.History) {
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
        key={value}
        ref={this.commitListRef}
        gitHubRepository={this.props.repository.gitHubRepository}
        isLocalRepository={this.props.isLocalRepository}
        commitLookup={this.props.commitLookup}
        commitSHAs={commitSHAs}
        branches={value === 'all' ? this.props.historyBranches : undefined}
        mainTip={
          value === 'all'
            ? (defaultBranch ?? this.props.currentBranch)?.tip.sha
            : undefined
        }
        isComparison={formState.kind === HistoryTabMode.Compare}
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
          (formState.kind === HistoryTabMode.Compare &&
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
        onCompareListScrolled={this.props.onCompareListScrolled}
        compareListScrollTop={this.props.compareListScrollTop}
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
      gitHubRepository: this.props.repository.gitHubRepository,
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
    const formState = compareState.formState

    if (formState.kind === HistoryTabMode.Compare) {
      // as the app is currently comparing the current branch to some other
      // branch, everything needed should be loaded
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
      request.finally(() => {
        // deferring unsetting this flag to some time _after_ the commits
        // have been appended to prevent eagerly adding more commits due
        // to scroll events (which fire indiscriminately)
        window.setTimeout(() => {
          if (this.loadingMoreCommitsPromise === request) {
            this.loadingMoreCommitsPromise = null
          }
        }, 500)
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

interface IHistoryScopePickerProps {
  readonly value: string
  readonly currentBranch: Branch | null
  readonly branches: ReadonlyArray<Branch>
  readonly onChange: (value: string) => void
}

/** Also provides branch navigation when the sidebar is collapsed. */
const HistoryScopePicker = React.memo(function HistoryScopePicker({
  value,
  currentBranch,
  branches,
  onChange,
}: IHistoryScopePickerProps) {
  const local = new Array<{ value: string; label: string }>()
  const remote = new Array<{ value: string; label: string }>()
  for (const branch of branches) {
    if (branch.ref === currentBranch?.ref && branch.ref !== value) {
      continue
    }
    const group = branch.type === BranchType.Local ? local : remote
    group.push({ value: branch.ref, label: branch.name })
  }

  return (
    <Select
      value={value}
      onChange={onChange}
      prefix={<Octicon symbol={octicons.gitBranch} height={token.fontSizeLG} />}
      options={[
        ...(value === 'compare' ? [{ value, label: '分支比较' }] : []),
        {
          value: 'current',
          label: currentBranch
            ? `当前分支 · ${currentBranch.name}`
            : '当前分支',
        },
        { value: 'all', label: '所有分支' },
        ...(local.length ? [{ label: '本地分支', options: local }] : []),
        ...(remote.length ? [{ label: '远程分支', options: remote }] : []),
      ]}
    />
  )
})

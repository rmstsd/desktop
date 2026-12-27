import { Chip } from '../lib/antd-ui/chip'
import { Tabs } from '../lib/antd-ui/tabs'
import { showEditMenu } from '../lib/edit-menu'
import { TextField } from '../lib/antd-ui/textfield'
import { Input } from '../lib/antd-ui/input'
import { Button } from '../lib/antd-ui/button'
import { x as clearIcon } from '../octicons/octicons.generated'
import { Octicon } from '../octicons'
import { controlAttributes } from '../lib/aria-types'
import classNames from 'classnames'
import { ListBox } from '../lib/antd-ui/list-box'
import { Header } from '../lib/antd-ui/header'
import { Select } from '../lib/antd-ui/select'
import { Label } from '../lib/antd-ui/label'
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
import { BranchList } from '../branches'

import { IBranchListItem } from '../branches/group-branches'

import { CompareBranchListItem } from './compare-branch-list-item'

import * as octicons from '../octicons/octicons.generated'
import { SelectionSource } from '../lib/filter-list'
import { IMatches } from '../../lib/fuzzy-find'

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
  /**
   * This branch should only be used when tracking interactions that the user is performing.
   *
   * For all other cases, use the prop
   */
  readonly focusedBranch: Branch | null

  /** Data to be reordered via keyboard */
  readonly keyboardReorderData?: KeyboardInsertionData
}

/** If we're within this many rows from the bottom, load the next history batch. */
const CloseToBottomThreshold = 10

export class CompareSidebar extends React.Component<
  ICompareSidebarProps,
  ICompareSidebarState
> {
  private textbox: HTMLInputElement | null = null
  private readonly loadChangedFilesScheduler = new ThrottledScheduler(200)
  private branchList: BranchList | null = null
  private commitListRef = React.createRef<CommitList>()
  private loadingMoreCommitsPromise: Promise<void> | null = null
  private resultCount = 0

  public constructor(props: ICompareSidebarProps) {
    super(props)

    this.state = { focusedBranch: null }
  }

  public componentWillReceiveProps(nextProps: ICompareSidebarProps) {
    const newFormState = nextProps.compareState.formState
    const oldFormState = this.props.compareState.formState

    if (historyValue(newFormState) !== historyValue(oldFormState)) {
      this.setState({ keyboardReorderData: undefined })
      this.loadingMoreCommitsPromise = null
      this.loadChangedFilesScheduler.clear()
    }

    if (
      newFormState.kind !== oldFormState.kind &&
      newFormState.kind === HistoryTabMode.History
    ) {
      this.setState({
        focusedBranch: null,
      })
      return
    }

    if (
      newFormState.kind !== HistoryTabMode.History &&
      oldFormState.kind !== HistoryTabMode.History
    ) {
      const oldBranch = oldFormState.comparisonBranch
      const newBranch = newFormState.comparisonBranch

      if (oldBranch.ref !== newBranch.ref) {
        // ensure the focused branch is in sync with the chosen branch
        this.setState({
          focusedBranch: newBranch,
        })
      }
    }
  }

  public componentDidUpdate(prevProps: ICompareSidebarProps) {
    const { showBranchList } = this.props.compareState

    if (showBranchList === prevProps.compareState.showBranchList) {
      return
    }

    if (this.textbox !== null) {
      if (showBranchList) {
        this.textbox.focus()
      } else if (!showBranchList) {
        this.textbox.blur()
      }
    }
  }

  public focusHistory() {
    this.commitListRef.current?.focus()
  }

  public componentWillMount() {
    this.props.dispatcher.initializeCompare(this.props.repository)
  }

  public componentWillUnmount() {
    this.textbox = null
    this.loadChangedFilesScheduler.clear()

    // by hiding the branch list here when the component is torn down
    // we ensure any ahead/behind computation work is discarded
    this.props.dispatcher.updateCompareForm(this.props.repository, {
      showBranchList: false,
    })
  }

  public render() {
    const { branches, filterText, showBranchList, formState } =
      this.props.compareState
    const value = historyValue(formState)
    const placeholderText = getPlaceholderText(this.props.compareState)

    return (
      <div id="compare-view" role="tabpanel" aria-labelledby="history-tab">
        <div className="compare-form">
          <HistoryScopePicker
            value={value}
            branches={this.props.historyBranches}
            currentBranch={this.props.currentBranch}
            onChange={this.onHistoryScopeChanged}
          />
          {(value === 'current' || value === 'compare') &&
            (branches.length > 0 || showBranchList) && (
              <div
                className={classNames('fancy-text-box-component', {
                  disabled: !branches.some(b => !b.isDesktopForkRemoteBranch),
                })}
              >
                <Octicon
                  symbol={octicons.gitBranch}
                  className="fancy-octicon"
                />
                <TextField
                  className="text-box-component display-clear-button"
                  onChange={this.onBranchFilterTextChanged}
                  isDisabled={!branches.some(b => !b.isDesktopForkRemoteBranch)}
                  value={filterText}
                  {...controlAttributes({ label: '选择要比较的分支' })}
                >
                  <Input
                    ref={this.onTextBoxRef}
                    placeholder={placeholderText}
                    onFocus={this.onTextBoxFocused}
                    spellCheck={false}
                    onKeyDown={this.onBranchFilterKeyDown}
                    onContextMenu={showEditMenu}
                  />
                  {filterText && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="clear-button"
                      onPress={event => {
                        const input =
                          event.target.parentElement?.querySelector('input')
                        this.onBranchFilterTextChanged('')
                        this.handleEscape()
                        input?.focus()
                      }}
                    >
                      <span className="sr-only">清空</span>
                      <Octicon symbol={clearIcon} />
                    </Button>
                  )}
                </TextField>
              </div>
            )}
        </div>

        {showBranchList ? this.renderFilterList() : this.renderCommits()}
      </div>
    )
  }

  private onHistoryScopeChanged = (value: string) => {
    this.props.dispatcher.showBranchHistory(
      this.props.repository,
      value === 'current' || value === 'all' ? value : { ref: value }
    )
  }

  private onBranchesListRef = (branchList: BranchList | null) => {
    this.branchList = branchList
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

  private filterListResultsChanged = (resultCount: number) => {
    this.resultCount = resultCount
  }

  private viewHistoryForBranch = () => {
    this.props.dispatcher.executeCompare(this.props.repository, {
      kind: HistoryTabMode.History,
    })

    this.props.dispatcher.updateCompareForm(this.props.repository, {
      showBranchList: false,
    })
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
            <Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>{currentlyComparedBranchName}</Chip> 已包含当前分支的所有提交
          </p>
        ) : (
          <p>
            当前分支已包含 <Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>{currentlyComparedBranchName}</Chip> 的所有提交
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

  private renderFilterList() {
    const { defaultBranch, branches, recentBranches, filterText } =
      this.props.compareState

    return (
      <BranchList
        repository={this.props.repository}
        ref={this.onBranchesListRef}
        defaultBranch={defaultBranch}
        currentBranch={this.props.currentBranch}
        allBranches={branches}
        recentBranches={recentBranches}
        filterText={filterText}
        textbox={this.textbox!}
        selectedBranch={this.state.focusedBranch}
        canCreateNewBranch={false}
        onSelectionChanged={this.onSelectionChanged}
        onItemClick={this.onBranchItemClicked}
        onFilterTextChanged={this.onBranchFilterTextChanged}
        renderBranch={this.renderCompareBranchListItem}
        getBranchAriaLabel={this.getBranchAriaLabel}
        onFilterListResultsChanged={this.filterListResultsChanged}
      />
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
        <Tabs
          className="desktop-tabs"
          orientation="horizontal"
          selectedKey={selectedTab}
          onSelectionChange={key => this.onTabClicked(Number(key))}
        >
          <Tabs.List className="tab-bar tabs">
            <Tabs.Tab id={0} className="tab-bar-item">
              <span>{`落后 (${formatNumber(formState.aheadBehind.behind)})`}</span>
            </Tabs.Tab>
            <Tabs.Tab id={1} className="tab-bar-item">
              <span>{`领先 (${formatNumber(formState.aheadBehind.ahead)})`}</span>
            </Tabs.Tab>
          </Tabs.List>
        </Tabs>
        {this.renderActiveTab(formState)}
      </div>
    )
  }

  private renderCompareBranchListItem = (
    item: IBranchListItem,
    matches: IMatches
  ) => {
    return (
      <CompareBranchListItem
        branch={item.branch}
        currentBranch={this.props.currentBranch}
        matches={matches}
        repository={this.props.repository}
        aheadBehindStore={this.props.aheadBehindStore}
      />
    )
  }

  private getBranchAriaLabel = (item: IBranchListItem): string => {
    return item.branch.name
  }

  private onBranchFilterKeyDown = (
    event: React.KeyboardEvent<HTMLInputElement>
  ) => {
    const key = event.key

    if (key === 'Enter') {
      if (this.resultCount === 0) {
        event.preventDefault()
        return
      }
      const branch = this.state.focusedBranch

      if (branch === null) {
        this.viewHistoryForBranch()
      } else {
        this.props.dispatcher.executeCompare(this.props.repository, {
          kind: HistoryTabMode.Compare,
          comparisonMode: ComparisonMode.Behind,
          branch,
        })

        this.props.dispatcher.updateCompareForm(this.props.repository, {
          filterText: branch.name,
        })
      }

      if (this.textbox) {
        this.textbox.blur()
      }
    } else if (key === 'Escape') {
      this.handleEscape()
    } else if (key === 'ArrowDown') {
      if (this.branchList !== null) {
        this.branchList.selectNextItem(true, 'down')
      }
    } else if (key === 'ArrowUp') {
      if (this.branchList !== null) {
        this.branchList.selectNextItem(true, 'up')
      }
    }
  }

  private handleEscape = () => {
    this.clearFilterState()
    if (this.textbox) {
      this.textbox.blur()
    }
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

  private onBranchFilterTextChanged = (filterText: string) => {
    if (filterText.length === 0) {
      this.setState({ focusedBranch: null })
    }

    this.props.dispatcher.updateCompareForm(this.props.repository, {
      filterText,
    })
  }

  private clearFilterState = () => {
    this.setState({
      focusedBranch: null,
    })

    this.props.dispatcher.updateCompareForm(this.props.repository, {
      filterText: '',
    })

    this.viewHistoryForBranch()
  }

  private onBranchItemClicked = (branch: Branch) => {
    this.props.dispatcher.executeCompare(this.props.repository, {
      kind: HistoryTabMode.Compare,
      comparisonMode: ComparisonMode.Behind,
      branch,
    })

    this.setState({
      focusedBranch: null,
    })

    this.props.dispatcher.updateCompareForm(this.props.repository, {
      filterText: branch.name,
      showBranchList: false,
    })
  }

  private onSelectionChanged = (
    branch: Branch | null,
    source: SelectionSource
  ) => {
    this.setState({
      focusedBranch: branch,
    })
  }

  private onTextBoxFocused = () => {
    this.props.dispatcher.updateCompareForm(this.props.repository, {
      showBranchList: true,
    })
  }

  private onTextBoxRef = (textbox: HTMLInputElement) => {
    this.textbox = textbox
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

function getPlaceholderText(state: ICompareState) {
  const { branches, formState } = state

  if (!branches.some(b => !b.isDesktopForkRemoteBranch)) {
    return '没有可比较的分支'
  } else if (formState.kind === HistoryTabMode.History) {
    return '选择要比较的分支…'
  } else {
    return undefined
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
  const local = new Array<React.JSX.Element>()
  const remote = new Array<React.JSX.Element>()
  for (const branch of branches) {
    if (branch.ref === currentBranch?.ref && branch.ref !== value) {
      continue
    }
    const group = branch.type === BranchType.Local ? local : remote
    group.push(
      <ListBox.Item
        key={branch.ref}
        id={String(branch.ref)}
        textValue={String(branch.name)}
      >
        {branch.name}
        <ListBox.ItemIndicator />
      </ListBox.Item>
    )
  }

  return (
    <Select
      className="select-component history-scope"
      value={value ?? null}
      onChange={key => {
        if (key !== null) {
          onChange(String(key))
        }
      }}
    >
      <Label>范围</Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          {value === 'compare' && (
            <ListBox.Item id={String('compare')} textValue="分支比较">
              分支比较
              <ListBox.ItemIndicator />
            </ListBox.Item>
          )}
          <ListBox.Item
            id={String('current')}
            textValue={String(
              currentBranch ? `当前分支 · ${currentBranch.name}` : '当前分支'
            )}
          >
            {currentBranch ? `当前分支 · ${currentBranch.name}` : '当前分支'}
            <ListBox.ItemIndicator />
          </ListBox.Item>
          <ListBox.Item id={String('all')} textValue="所有分支">
            所有分支
            <ListBox.ItemIndicator />
          </ListBox.Item>
          {local.length > 0 && (
            <ListBox.Section>
              <Header>本地分支</Header>
              {local}
            </ListBox.Section>
          )}
          {remote.length > 0 && (
            <ListBox.Section>
              <Header>远程分支</Header>
              {remote}
            </ListBox.Section>
          )}
        </ListBox>
      </Select.Popover>
    </Select>
  )
})

import { Flex, Typography } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import * as React from 'react'
import memoize from 'memoize-one'
import { GitHubRepository } from '../../models/github-repository'
import { Branch, BranchType } from '../../models/branch'
import type { IHistorySearchResult } from '../../lib/app-state'
import { Commit, CommitOneLine, getCommitMessage } from '../../models/commit'
import { CommitListItem } from './commit-list-item'
import { CommitGraph, layoutCommitGraph } from './commit-graph'
import { KeyboardInsertionData, List } from '../lib/list'
import { arrayEquals } from '../../lib/equality'
import { getCommitReorderTarget } from '../../lib/commit-reorder'
import { DragData, DragType } from '../../models/drag-drop'
import classNames from 'classnames'
import memoizeOne from 'memoize-one'
import { IMenuItem, showContextualMenu } from '../../lib/menu-item'
import { getDotComAPIEndpoint } from '../../lib/api'
import { writeClipboardText } from '../main-process-proxy'
import { RowIndexPath } from '../lib/list/list-row-index-path'
import { assertNever } from '../../lib/fatal-error'
import { CommitDragElement } from '../drag-elements/commit-drag-element'
import { AriaLiveContainer } from '../accessibility/aria-live-container'
import debounce from 'lodash/debounce'

import { KeyboardShortcut } from '../keyboard-shortcut/keyboard-shortcut'
import { Account } from '../../models/account'

const RowHeight = 50

interface ICommitListProps {
  /** The GitHub repository associated with this commit (if found) */
  readonly gitHubRepository: GitHubRepository | null

  /** The list of commits SHAs to display, in order. */
  readonly commitSHAs: ReadonlyArray<string>

  /** Branches to annotate at their tips in combined history. */
  readonly branches?: ReadonlyArray<Branch>

  /** Reserve the first lane for this branch in combined history. */
  readonly mainTip?: string
  readonly isComparison?: boolean
  readonly search?: IHistorySearchResult
  readonly compact?: boolean
  readonly headSHA?: string
  /** Remote-tracking branch included alongside HEAD in current history. */
  readonly upstream?: string | null

  /** The commits loaded, keyed by their full SHA. */
  readonly commitLookup: Map<string, Commit>

  /** The SHAs of the selected commits */
  readonly selectedSHAs: ReadonlyArray<string>

  /** Whether or not commits in this list can be undone. */
  readonly canUndoCommits?: boolean

  /** Whether or not commits in this list can be amended. */
  readonly canAmendCommits?: boolean

  /** Whether or the user can reset to commits in this list. */
  readonly canResetToCommits?: boolean

  /** The list of known local commits for the current branch */
  readonly localCommitSHAs: ReadonlyArray<string>

  /** The message to display inside the list when no results are displayed */
  readonly emptyListMessage?: React.JSX.Element | string

  /** Data to be reordered via keyboard */
  readonly keyboardReorderData?: KeyboardInsertionData

  /** Callback which fires when a commit has been selected in the list */
  readonly onCommitsSelected?: (
    commits: ReadonlyArray<Commit>,
    isContiguous: boolean
  ) => void

  /** Callback that fires when a scroll event has occurred */
  readonly onScroll?: (start: number, end: number) => void

  /** Callback to fire to undo a given commit in the current repository */
  readonly onUndoCommit?: (commit: Commit) => void

  /** Callback to fire to reset to a given commit in the current repository */
  readonly onResetToCommit?: (commit: Commit) => void

  /** Callback to fire to revert a given commit in the current repository */
  readonly onRevertCommit?: (commit: Commit) => void

  readonly onAmendCommit?: (commit: Commit, isLocalCommit: boolean) => void

  /** Callback to fire to open a given commit on GitHub */
  readonly onViewCommitOnGitHub?: (sha: string) => void

  /** Callback to fire to cancel a keyboard reordering operation */
  readonly onCancelKeyboardReorder?: () => void

  /**
   * Callback to fire to create a branch from a given commit in the current
   * repository
   */
  readonly onCreateBranch?: (commit: CommitOneLine) => void

  /**
   * Callback to fire to checkout the selected commit in the current
   * repository
   */
  readonly onCheckoutCommit?: (commit: CommitOneLine) => void

  /** Callback to fire to open the dialog to create a new tag on the given commit */
  readonly onCreateTag?: (targetCommitSha: string) => void

  /** Callback to fire to delete an unpushed tag */
  readonly onDeleteTag?: (tagName: string) => void

  /**
   * A handler called whenever the user drops commits on the list to be inserted.
   *
   * @param baseCommit - The commit before the selected commits will be inserted.
   *                     This will be null when commits must be inserted at the
   *                     end of the list.
   * @param commitsToInsert -  The commits dropped by the user.
   */
  readonly onDropCommitInsertion?: (
    baseCommit: Commit | null,
    commitsToInsert: ReadonlyArray<Commit>,
    lastRetainedCommitRef: string | null
  ) => void

  /** Callback to fire to cherry picking the commit  */
  readonly onCherryPick?: (commits: ReadonlyArray<CommitOneLine>) => void

  /** Callback to fire to start reordering commits with the keyboard */
  readonly onKeyboardReorder?: (toReorder: ReadonlyArray<Commit>) => void

  /** Callback to fire to squashing commits  */
  readonly onSquash?: (
    toSquash: ReadonlyArray<Commit>,
    squashOnto: Commit,
    lastRetainedCommitRef: string | null,
    isInvokedByContextMenu: boolean
  ) => void

  /**
   * Optional callback that fires on page scroll in order to allow passing
   * a new scrollTop value up to the parent component for storing.
   */
  readonly onCompareListScrolled?: (scrollTop: number) => void

  /* The scrollTop of the compareList. It is stored to allow for scroll position persistence */
  readonly compareListScrollTop?: number

  /* Whether the repository is local (it has no remotes) */
  readonly isLocalRepository: boolean

  /* Tags that haven't been pushed yet. This is used to show the unpushed indicator */
  readonly tagsToPush?: ReadonlyArray<string>

  /** Whether or not commits in this list can be reordered. */
  readonly reorderingEnabled?: boolean

  /** Whether a multi commit operation is in progress (in particular the
   * conflicts resolution step allows interaction with history) */
  readonly isMultiCommitOperationInProgress?: boolean

  /** Whether assisted execution or retained recovery locks this repository. */
  readonly isAssistedCommitRepositoryLocked?: boolean

  /** Callback to render commit drag element */
  readonly onRenderCommitDragElement?: (
    commit: Commit,
    selectedCommits: ReadonlyArray<Commit>
  ) => void

  /** Callback to remove commit drag element */
  readonly onRemoveCommitDragElement?: () => void

  /** Whether reordering should be enabled on the commit list */
  readonly disableReordering?: boolean

  /** Whether squashing should be enabled on the commit list */
  readonly disableSquashing?: boolean

  /** Shas that should be highlighted */
  readonly shasToHighlight?: ReadonlyArray<string>

  readonly accounts: ReadonlyArray<Account>

  /** This will make the list semantics friendly to screen reader users in browse mode. */
  readonly isInformationalView?: boolean
}

interface ICommitListState {
  /**
   * Aria live message used to guide users through the keyboard reordering
   * process.
   */
  readonly reorderingMessage: string
}

/** A component which displays the list of commits. */
export class CommitList extends React.Component<
  ICommitListProps,
  ICommitListState
> {
  private commitsHash = memoize(makeCommitsHash, arrayEquals)
  private commitGraph = memoizeOne(layoutCommitGraph)
  private contextMatches = memoizeOne((search?: IHistorySearchResult) =>
    search && !search.query.allHistory && !search.query.onlyMatches
      ? new Set(search.matches)
      : undefined
  )
  private branchTips = memoizeOne((branches?: ReadonlyArray<Branch>) => {
    const tips = new Map<string, Branch[]>()
    for (const branch of branches ?? []) {
      const branchRefs = tips.get(branch.tip.sha) ?? []
      branchRefs.push(branch)
      branchRefs.sort((first, second) => {
        if (first.type === second.type) {
          return 0
        }

        return first.type === BranchType.Remote ? -1 : 1
      })
      tips.set(branch.tip.sha, branchRefs)
    }
    return tips
  })
  private commitIndexBySha = memoizeOne(
    (commitSHAs: ReadonlyArray<string>) =>
      new Map(commitSHAs.map((sha, index) => [sha, index]))
  )

  // --date-order places every child before its parents. Following all parents
  // from HEAD also handles interleaved commits and merges across page boundaries.
  private findIncoming = memoizeOne(
    (
      head: string,
      shas: ReadonlyArray<string>,
      lookup: ReadonlyMap<string, Commit>
    ) => {
      const pending = new Set([head])
      const incoming = new Set<string>()
      for (const sha of shas) {
        if (!pending.delete(sha)) {
          incoming.add(sha)
          continue
        }
        for (const parent of lookup.get(sha)?.parentSHAs ?? []) {
          pending.add(parent)
        }
      }
      return incoming
    }
  )

  private get incoming() {
    const { upstream, headSHA, commitSHAs, commitLookup, search } = this.props
    if (!upstream || !headSHA || search?.query.allHistory) return undefined
    return this.findIncoming(
      headSHA,
      search?.originalCommitSHAs ?? commitSHAs,
      commitLookup
    )
  }

  private get hasIncomingSelection() {
    const incoming = this.incoming
    return (
      !!incoming?.size && this.props.selectedSHAs.some(sha => incoming.has(sha))
    )
  }

  // An insertion gap in the combined graph must refer to a commit on HEAD.
  private reorderHistory = memoizeOne(
    (shas: ReadonlyArray<string>, incoming?: ReadonlySet<string>) => {
      if (!incoming?.size) {
        return { shas, gaps: undefined, index: this.commitIndexBySha(shas) }
      }
      const local: string[] = []
      const gaps = [0]
      const index = new Map<string, number>()
      for (const sha of shas) {
        if (!incoming.has(sha)) {
          index.set(sha, local.length)
          local.push(sha)
        }
        gaps.push(local.length)
      }
      return { shas: local, gaps, index }
    }
  )

  private containerRef = React.createRef<HTMLDivElement>()
  private listRef = React.createRef<List>()

  /** Lane count of the currently visible rows, set during render. */

  // This function is debounced to avoid updating the aria live region too
  // frequently on every key press.
  private updateKeyboardReorderingMessage = debounce(
    (insertionIndexPath: RowIndexPath | null) => {
      const { keyboardReorderData } = this.props

      if (keyboardReorderData === undefined) {
        this.setState({ reorderingMessage: '' })
        return
      }

      const count = keyboardReorderData.commits.length

      if (insertionIndexPath !== null) {
        const { row } = insertionIndexPath

        const insertionPoint =
          row < this.props.commitSHAs.length
            ? `第 ${row + 1} 个提交之前`
            : `第 ${row} 个提交之后`

        this.setState({
          reorderingMessage: `按回车键将选中的 ${count} 个提交移到${insertionPoint}，按 Esc 取消。`,
        })
        return
      }

      this.setState({
        reorderingMessage: `使用上下方向键为选中的 ${count} 个提交选择新位置，按回车键确认，按 Esc 取消。`,
      })
    },
    500
  )

  public constructor(props: ICommitListProps) {
    super(props)

    this.state = {
      reorderingMessage: '',
    }
  }

  public componentDidUpdate(prevProps: ICommitListProps) {
    const { search } = this.props
    if (search && search !== prevProps.search && !this.contextMatches(search)) {
      this.listRef.current?.scrollToTop()
    }
    if (this.props.keyboardReorderData !== prevProps.keyboardReorderData) {
      this.updateKeyboardReorderingMessage(null)
    }
  }

  private getVisibleCommits(): ReadonlyArray<Commit> {
    const commits = new Array<Commit>()
    for (const sha of this.props.commitSHAs) {
      const commitMaybe = this.props.commitLookup.get(sha)
      // this should never be undefined, but just in case
      if (commitMaybe !== undefined) {
        commits.push(commitMaybe)
      }
    }
    return commits
  }

  private isLocalCommit = (sha: string) =>
    this.props.localCommitSHAs.includes(sha)

  private renderCommit = (row: number) => {
    const sha = this.props.commitSHAs[row]
    const commit = this.props.commitLookup.get(sha)

    if (commit == null) {
      if (__DEV__) {
        log.warn(
          `[CommitList]: the commit '${sha}' does not exist in the cache`
        )
      }
      return null
    }

    const incoming = this.incoming
    const isIncoming = incoming?.has(sha)
    const hasIncomingSelection = this.hasIncomingSelection
    // An unselected row can start a new drag before the selection updates.
    const dragsIncoming =
      isIncoming ||
      (hasIncomingSelection && this.props.selectedSHAs.includes(sha))
    const isLocal = !isIncoming && this.isLocalCommit(commit.sha)
    const unpushedTags = this.getUnpushedTags(commit)
    const { commitSHAs, commitLookup, mainTip, isComparison } = this.props
    const graph = this.props.isInformationalView
      ? undefined
      : this.commitGraph(
          commitSHAs,
          commitLookup,
          mainTip,
          isComparison,
          incoming
        )

    const showUnpushedIndicator =
      (isLocal || unpushedTags.length > 0) &&
      this.props.isLocalRepository === false

    return (
      <CommitListItem
        key={commit.sha}
        isHead={commit.sha === this.props.headSHA}
        graph={
          graph && <CommitGraph row={graph.rows[row]} height={RowHeight} />
        }
        branchRefs={this.branchTips(this.props.branches).get(commit.sha)}
        gitHubRepository={this.props.gitHubRepository}
        incomingBranch={isIncoming ? this.props.upstream : undefined}
        showUnpushedIndicator={showUnpushedIndicator}
        unpushedIndicatorTitle={this.getUnpushedIndicatorTitle(
          isLocal,
          unpushedTags.length
        )}
        commit={commit}
        compact={this.props.compact}
        isSearchMatch={this.contextMatches(this.props.search)?.has(sha)}
        isDraggable={
          !dragsIncoming &&
          this.props.isMultiCommitOperationInProgress === false &&
          this.props.isAssistedCommitRepositoryLocked !== true &&
          !this.inKeyboardReorderMode
        }
        onSquash={this.onSquash}
        selectedCommits={this.selectedCommits}
        onRenderCommitDragElement={this.props.onRenderCommitDragElement}
        onRemoveDragElement={this.props.onRemoveCommitDragElement}
        disableSquashing={
          this.props.disableSquashing || isIncoming || hasIncomingSelection
        }
        accounts={this.props.accounts}
      />
    )
  }

  private get inKeyboardReorderMode() {
    return this.props.keyboardReorderData !== undefined
  }

  private getLastRetainedCommitRef(indexes: ReadonlyArray<number>) {
    const maxIndex = Math.max(...indexes)
    const lastIndex = this.props.commitSHAs.length - 1
    /* If the commit is the first commit in the branch, you cannot reference it
    using the sha */
    const lastRetainedCommitRef =
      maxIndex !== lastIndex ? `${this.props.commitSHAs[maxIndex]}^` : null
    return lastRetainedCommitRef
  }

  private onSquash = (
    toSquash: ReadonlyArray<Commit>,
    squashOnto: Commit,
    isInvokedByContextMenu: boolean
  ) => {
    const incoming = this.incoming
    if (
      incoming?.has(squashOnto.sha) ||
      toSquash.some(c => incoming?.has(c.sha))
    ) {
      return
    }
    const indexes = [...toSquash, squashOnto].map(v =>
      this.props.commitSHAs.findIndex(sha => sha === v.sha)
    )
    this.props.onSquash?.(
      toSquash,
      squashOnto,
      this.getLastRetainedCommitRef(indexes),
      isInvokedByContextMenu
    )
  }

  private getUnpushedIndicatorTitle(
    isLocalCommit: boolean,
    numUnpushedTags: number
  ) {
    if (isLocalCommit) {
      return '此提交尚未推送到远程仓库'
    }

    if (numUnpushedTags > 0) {
      return `此提交有 ${numUnpushedTags} 个标签待推送`
    }

    return undefined
  }

  private get selectedCommits() {
    return this.lookupCommits(this.props.selectedSHAs)
  }

  private getUnpushedTags(commit: Commit) {
    const tagsToPushSet = new Set(this.props.tagsToPush ?? [])
    return commit.tags.filter(tagName => tagsToPushSet.has(tagName))
  }

  private onSelectionChanged = (rows: ReadonlyArray<number>) => {
    const selectedShas = rows.map(r => this.props.commitSHAs[r])
    const selectedCommits = this.lookupCommits(selectedShas)
    this.props.onCommitsSelected?.(selectedCommits, this.isContiguous(rows))
  }

  /** Filtered results and diverged branches can have unrelated adjacent rows. */
  private isContiguous(indexes: ReadonlyArray<number>) {
    if (indexes.length <= 1) {
      return true
    }

    const { search, commitSHAs, commitLookup } = this.props
    const filtered = search && !this.contextMatches(search)
    const incoming = this.incoming
    const sorted = indexes.toSorted((a, b) => a - b)
    for (let i = 1; i < sorted.length; i++) {
      const newer = sorted[i - 1]
      const older = sorted[i]
      if (newer + 1 !== older) {
        return false
      }
      if (
        (filtered ||
          incoming?.has(commitSHAs[newer]) ||
          incoming?.has(commitSHAs[older])) &&
        commitLookup.get(commitSHAs[newer])?.parentSHAs[0] !== commitSHAs[older]
      ) {
        return false
      }
    }

    return true
  }

  // This is required along with onSelectedRangeChanged in the case of a user
  // paging up/down or using arrow keys up/down.
  private onSelectedRowChanged = (row: number) => {
    const sha = this.props.commitSHAs[row]
    const commit = this.props.commitLookup.get(sha)
    if (commit) {
      this.props.onCommitsSelected?.([commit], true)
    }
  }

  private lookupCommits(
    commitSHAs: ReadonlyArray<string>
  ): ReadonlyArray<Commit> {
    const commits: Commit[] = []
    commitSHAs.forEach(sha => {
      const commit = this.props.commitLookup.get(sha)
      if (commit === undefined) {
        log.warn(
          '[Commit List] - Unable to lookup commit from sha - This should not happen.'
        )
        return
      }
      commits.push(commit)
    })
    return commits
  }

  private onScroll = (scrollTop: number, clientHeight: number) => {
    const numberOfRows = Math.ceil(clientHeight / RowHeight)
    const top = Math.floor(scrollTop / RowHeight)
    const bottom = top + numberOfRows
    this.props.onScroll?.(top, bottom)

    // Pass new scroll value so the scroll position will be remembered (if the callback has been supplied).
    this.props.onCompareListScrolled?.(scrollTop)
  }

  private rowForSHA(sha: string) {
    return this.commitIndexBySha(this.props.commitSHAs).get(sha) ?? -1
  }

  private getRowCustomClassMap = () => {
    const { commitSHAs, shasToHighlight } = this.props
    if (shasToHighlight === undefined || shasToHighlight.length === 0) {
      return undefined
    }

    const rowsForShasNotInDiff = commitSHAs
      .filter(sha => shasToHighlight.includes(sha))
      .map(sha => this.rowForSHA(sha))

    if (rowsForShasNotInDiff.length === 0) {
      return undefined
    }

    const rowClassMap = new Map<string, ReadonlyArray<number>>()
    rowClassMap.set('highlighted', rowsForShasNotInDiff)
    return rowClassMap
  }

  public focus() {
    this.listRef.current?.focus()
  }

  public render() {
    const {
      commitSHAs,
      selectedSHAs,
      shasToHighlight,
      emptyListMessage,
      reorderingEnabled,
      isMultiCommitOperationInProgress,
      isAssistedCommitRepositoryLocked,
    } = this.props
    if (commitSHAs.length === 0) {
      return (
        <Flex
          className="commit-list-empty-state"
          align="center"
          justify="center"
          style={{ padding: token.padding }}
        >
          {emptyListMessage ?? '暂无提交记录'}
        </Flex>
      )
    }

    const classes = classNames('history-commit-list', {
      'has-highlighted-commits':
        shasToHighlight !== undefined && shasToHighlight.length > 0,
    })

    const selectedRows = selectedSHAs
      .map(sha => this.rowForSHA(sha))
      .filter(r => r !== -1)

    return (
      <div id="commit-list" className={classes} ref={this.containerRef}>
        {this.renderReorderCommitsHint()}
        <List
          ariaLabel="提交记录"
          role={this.props.isInformationalView === true ? 'list' : 'listbox'}
          ref={this.listRef}
          rowCount={commitSHAs.length}
          rowHeight={RowHeight}
          selectedRows={selectedRows}
          scrollToRow={
            this.contextMatches(this.props.search) ? selectedRows[0] : undefined
          }
          rowRenderer={this.renderCommit}
          canDropDataInsertion={this.canDropDataInsertion}
          onDropDataInsertion={this.onDropDataInsertion}
          onSelectionChanged={this.onSelectionChanged}
          onSelectedRowChanged={this.onSelectedRowChanged}
          onKeyboardInsertionIndexPathChanged={
            this.onKeyboardInsertionIndexPathChanged
          }
          onCancelKeyboardInsertion={this.props.onCancelKeyboardReorder}
          onConfirmKeyboardInsertion={this.onConfirmKeyboardReorder}
          onRowContextMenu={this.onRowContextMenu}
          selectionMode="multi"
          onScroll={this.onScroll}
          keyboardInsertionData={this.props.keyboardReorderData}
          keyboardInsertionElementRenderer={this.renderKeyboardInsertionElement}
          insertionDragType={
            reorderingEnabled === true &&
            isMultiCommitOperationInProgress === false &&
            isAssistedCommitRepositoryLocked !== true
              ? DragType.Commit
              : undefined
          }
          invalidationProps={{
            commits: this.props.commitSHAs,
            headSHA: this.props.headSHA,
            upstream: this.props.upstream,
            branches: this.props.branches,
            mainTip: this.props.mainTip,
            isComparison: this.props.isComparison,
            localCommitSHAs: this.props.localCommitSHAs,
            commitLookupHash: this.commitsHash(this.getVisibleCommits()),
            tagsToPush: this.props.tagsToPush,
            shasToHighlight: this.props.shasToHighlight,
            search: this.props.search,
            compact: this.props.compact,
            isAssistedCommitRepositoryLocked,
          }}
          setScrollTop={this.props.compareListScrollTop}
          rowCustomClassNameMap={this.getRowCustomClassMap()}
        />
        <AriaLiveContainer message={this.state.reorderingMessage} />
      </div>
    )
  }

  private renderReorderCommitsHint = () => {
    if (!this.inKeyboardReorderMode) {
      return null
    }

    return (
      <Flex
        className="commit-reorder-hint"
        vertical={true}
        gap={token.marginXS}
        style={{ padding: token.paddingSM }}
      >
        <Typography.Text strong={true}>调整提交顺序</Typography.Text>
        <Typography.Text>
          使用 <KeyboardShortcut darwinKeys={['↑']} keys={['↑']} />
          <KeyboardShortcut darwinKeys={['↓']} keys={['↓']} /> 选择新位置。
        </Typography.Text>
        <Typography.Text>
          按 <KeyboardShortcut darwinKeys={['⏎']} keys={['⏎']} /> 确认，按{' '}
          <KeyboardShortcut darwinKeys={['Esc']} keys={['Esc']} /> 取消。
        </Typography.Text>
      </Flex>
    )
  }

  private renderKeyboardInsertionElement = (
    data: KeyboardInsertionData
  ): React.JSX.Element | null => {
    const { commits } = data

    if (commits.length === 0) {
      return null
    }

    switch (data.type) {
      case DragType.Commit:
        return (
          <CommitDragElement
            commit={commits[0]}
            selectedCommits={commits}
            isKeyboardInsertion={true}
          />
        )
      default:
        return assertNever(data.type, `Unknown drag element type: ${data}`)
    }
  }

  private onRowContextMenu = (
    row: number,
    event: React.MouseEvent<HTMLDivElement>
  ) => {
    event.preventDefault()

    if (this.inKeyboardReorderMode) {
      return
    }

    const sha = this.props.commitSHAs[row]
    const commit = this.props.commitLookup.get(sha)
    if (commit === undefined) {
      if (__DEV__) {
        log.warn(
          `[CommitList]: the commit '${sha}' does not exist in the cache`
        )
      }
      return
    }

    let items: IMenuItem[] = []
    if (this.props.selectedSHAs.length > 1) {
      items = this.getContextMenuMultipleCommits(commit)
    } else {
      items = this.getContextMenuForSingleCommit(row, commit)
    }

    showContextualMenu(items, event)
  }

  private getContextMenuForSingleCommit(
    row: number,
    commit: Commit
  ): IMenuItem[] {
    const isIncoming = this.incoming?.has(commit.sha)
    const isLocal = !isIncoming && this.isLocalCommit(commit.sha)
    const isHead = this.props.headSHA
      ? this.props.headSHA === commit.sha
      : row === 0

    const canBeUndone = this.props.canUndoCommits === true && isLocal && isHead
    const canBeAmended = this.props.canAmendCommits === true && isHead
    // A mixed reset moves only the checked-out branch, even for published commits.
    const canBeResetTo =
      this.props.canResetToCommits === true &&
      !isIncoming &&
      this.props.headSHA !== undefined &&
      this.props.headSHA !== commit.sha &&
      this.props.isMultiCommitOperationInProgress !== true &&
      this.props.isAssistedCommitRepositoryLocked !== true

    let viewOnGitHubLabel = '在 GitHub 上查看'
    const gitHubRepository = this.props.gitHubRepository

    if (
      gitHubRepository &&
      gitHubRepository.endpoint !== getDotComAPIEndpoint()
    ) {
      viewOnGitHubLabel = '在 GitHub Enterprise 上查看'
    }

    const items: IMenuItem[] = []

    if (canBeAmended) {
      items.push({
        label: '修改提交',
        action: () => this.props.onAmendCommit?.(commit, isLocal),
      })
    }

    if (canBeUndone) {
      items.push({
        label: '撤销提交',
        action: () => {
          if (this.props.onUndoCommit) {
            this.props.onUndoCommit(commit)
          }
        },
        enabled: this.props.onUndoCommit !== undefined,
      })
    }

    items.push({
      label: '重置到此提交',
      action: () => {
        if (this.props.onResetToCommit) {
          this.props.onResetToCommit(commit)
        }
      },
      enabled: canBeResetTo && this.props.onResetToCommit !== undefined,
    })

    items.push({
      label: '检出此提交',
      action: () => {
        this.props.onCheckoutCommit?.(commit)
      },
      enabled: !isHead && this.props.onCheckoutCommit !== undefined,
    })

    items.push({
      label: '调整提交顺序',
      action: () => {
        this.props.onKeyboardReorder?.([commit])
      },
      enabled: !isIncoming && this.canReorder(),
    })

    items.push(
      {
        label: '还原此提交的更改',
        action: () => {
          if (this.props.onRevertCommit) {
            this.props.onRevertCommit(commit)
          }
        },
        enabled: !isIncoming && this.props.onRevertCommit !== undefined,
      },
      { type: 'separator' },
      {
        label: '从此提交新建分支',
        action: () => {
          if (this.props.onCreateBranch) {
            this.props.onCreateBranch(commit)
          }
        },
      },
      {
        label: '新建标签',
        action: () => this.props.onCreateTag?.(commit.sha),
        enabled: this.props.onCreateTag !== undefined,
      }
    )

    const deleteTagsMenuItem = this.getDeleteTagsMenuItem(commit)

    if (deleteTagsMenuItem !== null) {
      items.push(
        {
          type: 'separator',
        },
        deleteTagsMenuItem
      )
    }
    items.push(
      {
        label: '拣选提交',
        action: () => this.props.onCherryPick?.(this.selectedCommits),
        enabled: this.canCherryPick(),
      },
      { type: 'separator' },
      ...copyMessageItems([commit]),
      {
        label: '复制 SHA',
        action: () => writeClipboardText(commit.sha),
      },
      {
        label: '复制标签',
        action: () => writeClipboardText(commit.tags.join(' ')),
        enabled: commit.tags.length > 0,
      },
      {
        label: viewOnGitHubLabel,
        action: () => this.props.onViewCommitOnGitHub?.(commit.sha),
        enabled: !isLocal && !!gitHubRepository,
      }
    )

    return items
  }

  private canCherryPick(): boolean {
    const { onCherryPick, isMultiCommitOperationInProgress } = this.props
    return (
      onCherryPick !== undefined &&
      isMultiCommitOperationInProgress === false &&
      this.props.isAssistedCommitRepositoryLocked !== true
    )
  }

  private canReorder = () =>
    !this.hasIncomingSelection &&
    this.props.onKeyboardReorder !== undefined &&
    this.props.disableReordering === false &&
    this.props.isMultiCommitOperationInProgress === false &&
    this.props.isAssistedCommitRepositoryLocked !== true

  private canSquash(): boolean {
    const { onSquash, disableSquashing, isMultiCommitOperationInProgress } =
      this.props
    return (
      onSquash !== undefined &&
      !this.hasIncomingSelection &&
      disableSquashing === false &&
      isMultiCommitOperationInProgress === false &&
      this.props.isAssistedCommitRepositoryLocked !== true
    )
  }

  private getDeleteTagsMenuItem(commit: Commit): IMenuItem | null {
    const { onDeleteTag } = this.props
    const unpushedTags = this.getUnpushedTags(commit)

    if (
      onDeleteTag === undefined ||
      unpushedTags === undefined ||
      commit.tags.length === 0
    ) {
      return null
    }

    if (commit.tags.length === 1) {
      const tagName = commit.tags[0]

      return {
        label: `删除标签「${tagName}」`,
        action: () => onDeleteTag(tagName),
        enabled: unpushedTags.includes(tagName),
      }
    }

    // Convert tags to a Set to avoid O(n^2)
    const unpushedTagsSet = new Set(unpushedTags)

    return {
      label: '删除标签',
      submenu: commit.tags.map(tagName => {
        return {
          label: tagName,
          action: () => onDeleteTag(tagName),
          enabled: unpushedTagsSet.has(tagName),
        }
      }),
    }
  }

  private getContextMenuMultipleCommits(commit: Commit): IMenuItem[] {
    const count = this.props.selectedSHAs.length
    const ordered = this.selectedCommits.toSorted(
      (a, b) => this.rowForSHA(a.sha) - this.rowForSHA(b.sha)
    )

    return [
      ...copyMessageItems(ordered),
      {
        label: `拣选 ${count} 个提交`,
        action: () => this.props.onCherryPick?.(this.selectedCommits),
        enabled: this.canCherryPick(),
      },
      {
        label: `将 ${count} 个提交压缩为一个`,
        action: () => this.onSquash(this.selectedCommits, commit, true),
        enabled: this.canSquash(),
      },
      {
        label: `调整 ${count} 个提交的顺序`,
        action: () => this.props.onKeyboardReorder?.(this.selectedCommits),
        enabled: this.canReorder(),
      },
    ]
  }

  private onKeyboardInsertionIndexPathChanged = (indexPath: RowIndexPath) => {
    this.updateKeyboardReorderingMessage(indexPath)
  }

  private onConfirmKeyboardReorder = (
    indexPath: RowIndexPath,
    data: KeyboardInsertionData
  ) => {
    this.onDropDataInsertion(indexPath.row, data)
  }

  private getReorderTarget(row: number, data: DragData) {
    const { commitSHAs, commitLookup } = this.props
    if (
      this.props.onDropCommitInsertion === undefined ||
      this.props.reorderingEnabled !== true ||
      this.props.disableReordering === true ||
      this.props.isMultiCommitOperationInProgress !== false ||
      this.props.isAssistedCommitRepositoryLocked === true ||
      data.type !== DragType.Commit
    ) {
      return null
    }

    const history = this.reorderHistory(commitSHAs, this.incoming)
    const target = getCommitReorderTarget(
      history.shas,
      data.commits,
      history.gaps ? history.gaps[row] : row,
      history.index
    )
    if (target === null) {
      return null
    }

    const { baseCommitSHA, lastRetainedCommitRef } = target
    const baseCommit =
      baseCommitSHA === null ? null : commitLookup.get(baseCommitSHA)
    return baseCommit === undefined
      ? null
      : { baseCommit, lastRetainedCommitRef }
  }

  private canDropDataInsertion = (row: number, data: DragData) =>
    this.getReorderTarget(row, data) !== null

  private onDropDataInsertion = (row: number, data: DragData) => {
    const target = this.getReorderTarget(row, data)
    if (target === null) {
      if (this.inKeyboardReorderMode) {
        this.props.onCancelKeyboardReorder?.()
      }
      return
    }

    this.props.onDropCommitInsertion?.(
      target.baseCommit,
      data.commits,
      target.lastRetainedCommitRef
    )
  }
}

function copyMessageItems(commits: ReadonlyArray<Commit>): IMenuItem[] {
  const text = commits.map(getCommitMessage).filter(Boolean).join('\n\n')
  return text
    ? [{ label: '复制提交信息', action: () => writeClipboardText(text) }]
    : []
}

/**
 * Makes a hash of the commit's data that will be shown in a CommitListItem
 */
function commitListItemHash(commit: Commit): string {
  return `${commit.sha} ${commit.tags}`
}

function makeCommitsHash(commits: ReadonlyArray<Commit>): string {
  return commits.map(commitListItemHash).join(' ')
}

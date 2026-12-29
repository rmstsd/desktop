import { Button, Flex, Typography } from 'antd'
import { desktopToken as token } from './lib/antd-theme'
import {
  RepositoryFiles,
  WorkspaceTags,
  WorkspaceEmpty,
  WorkspaceSection,
} from './workspace-panels'
import { Octicon } from './octicons'
import * as octicons from './octicons/octicons.generated'
import { preserveChildFocus, trackFocusWithin } from './lib/focus-within'

import * as React from 'react'
import { Repository } from '../models/repository'
import { Commit, CommitOneLine } from '../models/commit'
import { TipState } from '../models/tip'
import { UiView } from './ui-view'
import { BranchSidebar } from './branches/branch-sidebar'
import { Changes, ChangesSidebar } from './changes'
import { MultipleSelection } from './changes/multiple-selection'
import { SelectedCommits, CompareSidebar } from './history'
import { Resizable } from './resizable'

import {
  IRepositoryState,
  RepositorySectionTab,
  ChangesSelectionKind,
  IConstrainedValue,
  CommitOptions,
} from '../lib/app-state'
import { Dispatcher } from './dispatcher'
import { IssuesStore, GitHubUserStore } from '../lib/stores'
import { assertNever } from '../lib/fatal-error'
import { Account } from '../models/account'

import { ImageDiffType } from '../models/diff'
import { IMenu } from '../models/app-menu'
import { StashDiffViewer } from './stashing'
import { StashedChangesLoadStates } from '../models/stash-entry'
import { TutorialPanel, TutorialWelcome, TutorialDone } from './tutorial'
import { TutorialStep, isValidTutorialStep } from '../models/tutorial-step'
import { AheadBehindStore } from '../lib/stores/ahead-behind-store'
import { dragAndDropManager } from '../lib/drag-and-drop-manager'
import { DragType } from '../models/drag-drop'
import { clamp } from '../lib/clamp'
import { PopupType } from '../models/popup'
import { isAssistedCommitRepositoryLocked } from '../models/assisted-commit-run'
import { isRepositoryAffectedByAssistedCommit } from '../lib/git/repository-operation'
import { CommitIdentityMode } from '../lib/managed-commit-identity'

interface IRepositoryViewProps {
  readonly commitIdentityMode?: CommitIdentityMode
  readonly repository: Repository
  readonly state: IRepositoryState
  readonly dispatcher: Dispatcher
  readonly sidebarWidth: IConstrainedValue
  readonly branchSidebarWidth: IConstrainedValue
  readonly commitSummaryWidth: IConstrainedValue
  readonly stashedFilesWidth: IConstrainedValue
  readonly issuesStore: IssuesStore
  readonly gitHubUserStore: GitHubUserStore
  readonly onViewCommitOnGitHub: (SHA: string, filePath?: string) => void
  readonly imageDiffType: ImageDiffType
  readonly hideWhitespaceInChangesDiff: boolean
  readonly hideWhitespaceInHistoryDiff: boolean
  readonly showSideBySideDiff: boolean
  readonly showDiffCheckMarks: boolean
  readonly askForConfirmationOnDiscardChanges: boolean
  readonly askForConfirmationOnCommitFilteredChanges: boolean
  readonly askForConfirmationOnDiscardStash: boolean
  readonly askForConfirmationOnCheckoutCommit: boolean
  readonly focusCommitMessage: boolean
  readonly commitSpellcheckEnabled: boolean
  readonly showCommitLengthWarning: boolean
  readonly accounts: ReadonlyArray<Account>

  /**
   * A value indicating whether or not the application is currently presenting
   * a modal dialog such as the preferences, or an error dialog
   */
  readonly isShowingModal: boolean

  /**
   * A value indicating whether or not the application is currently presenting
   * a foldout dialog such as the file menu, or the branches dropdown
   */
  readonly isShowingFoldout: boolean

  /**
   * Whether or not the user has a configured (explicitly,
   * or automatically) external editor. Used to
   * determine whether or not to render the action for
   * opening the repository in an external editor.
   */
  readonly isExternalEditorAvailable: boolean

  /** The name of the currently selected external editor */
  readonly externalEditorLabel?: string

  /** A cached entry representing an external editor found on the user's machine */
  readonly resolvedExternalEditor: string | null

  /**
   * Callback to open a selected file using the configured external editor
   *
   * @param fullPath The full path to the file on disk
   */
  readonly onOpenInExternalEditor: (fullPath: string) => void

  /**
   * The top-level application menu item.
   */
  readonly appMenu: IMenu | undefined

  readonly currentTutorialStep: TutorialStep

  readonly onExitTutorial: () => void
  readonly aheadBehindStore: AheadBehindStore
  readonly onCherryPick: (
    repository: Repository,
    commits: ReadonlyArray<CommitOneLine>
  ) => void

  /** Whether or not to show the changes filter */
  readonly showChangesFilter: boolean

  /**
   * Whether or not to skip blocking commit hooks when creating commits
   * by means of passing the `--no-verify` flag to git commit
   */
  readonly skipCommitHooks: boolean

  /**
   * Whether or not to add a `Signed-off-by` trailer to commit messages
   * by means of passing the `--signoff` flag to git commit
   */
  readonly signOffCommits: boolean

  /**
   * Whether or not to allow creating a commit without any file changes
   * by means of passing the `--allow-empty` flag to git commit.
   * This option resets to false after each commit.
   */
  readonly allowEmptyCommit: boolean

  /** Callback to set commit options for the given repository */
  readonly onUpdateCommitOptions: (
    repository: Repository,
    options: Partial<CommitOptions>
  ) => void
}

interface IRepositoryViewState {
  readonly customListWidth?: number
  readonly workspace: WorkspaceSection
  readonly commitMessageContainer: HTMLElement | null
}

export class RepositoryView extends React.Component<
  IRepositoryViewProps,
  IRepositoryViewState
> {
  private get workspaceListWidth() {
    return (
      this.state.customListWidth ??
      Math.min(
        this.props.sidebarWidth.max,
        Math.max(
          this.props.sidebarWidth.value,
          Math.round(window.innerWidth * 0.3)
        )
      )
    )
  }

  private onCommitMessageContainer = (element: HTMLDivElement | null) => {
    if (element !== this.state.commitMessageContainer)
      this.setState({ commitMessageContainer: element })
  }

  private onNavigateWorkspace = (workspace: WorkspaceSection) => {
    this.setState({ workspace })
    if (
      workspace === 'changes' ||
      workspace === 'history' ||
      workspace === 'tags'
    ) {
      this.props.dispatcher.changeRepositorySection(
        this.props.repository,
        workspace === 'changes'
          ? RepositorySectionTab.Changes
          : RepositorySectionTab.History
      )
    }
  }

  private onSelectTag = (name: string) => {
    this.props.dispatcher.showBranchHistory(this.props.repository, {
      ref: 'refs/tags/' + name,
    })
  }

  private renderWorkspaceNavigation() {
    const compact = this.props.branchSidebarWidth.max === 0
    const entries: ReadonlyArray<{
      key: WorkspaceSection
      label: string
      icon: typeof octicons.diff
    }> = [
      {
        key: 'changes',
        label:
          '本地更改 (' +
          this.props.state.changesState.workingDirectory.files.length +
          ')',
        icon: octicons.diff,
      },
      { key: 'history', label: '提交历史', icon: octicons.history },
      { key: 'tags', label: '标签列表', icon: octicons.tag },
      { key: 'files', label: '目录树', icon: octicons.fileDirectory },
    ]
    return (
      <Flex
        className="workspace-navigation"
        vertical={!compact}
        wrap={compact}
        gap={compact ? token.marginXXS : 0}
        style={{
          padding: token.paddingXXS,
          flex: 'none',
          borderBottom:
            token.lineWidth + 'px solid ' + token.colorBorderSecondary,
        }}
      >
        {!compact && (
          <Typography.Text
            strong={true}
            style={{
              paddingInline: token.paddingXS,
              lineHeight: `${token.controlHeightSM}px`,
            }}
          >
            工作空间
          </Typography.Text>
        )}
        {entries.map(entry => (
          <Button
            key={entry.key}
            size="small"
            id={
              entry.key === 'changes'
                ? 'changes-tab'
                : entry.key === 'history'
                  ? 'history-tab'
                  : undefined
            }
            type="text"
            icon={<Octicon symbol={entry.icon} />}
            onClick={() => this.onNavigateWorkspace(entry.key)}
            style={{
              justifyContent: 'start',
              background:
                this.state.workspace === entry.key
                  ? token.colorFillSecondary
                  : undefined,
              color: token.colorText,
            }}
          >
            {entry.label}
          </Button>
        ))}
      </Flex>
    )
  }

  private previousSection: RepositorySectionTab =
    this.props.state.selectedSection

  // Remember positions for tab changes without rendering the whole repository
  // for every native scroll event.
  private changesListScrollTop = 0
  private compareListScrollTop = 0
  private historyBeforeSearch?: ReadonlyArray<string>
  private forceCompareListScrollTop: boolean = false

  private readonly changesSidebarRef = React.createRef<ChangesSidebar>()
  private readonly compareSidebarRef = React.createRef<CompareSidebar>()

  private focusHistoryNeeded: boolean = false
  private focusChangesNeeded: boolean = false

  public constructor(props: IRepositoryViewProps) {
    super(props)

    this.state = {
      workspace:
        this.props.state.selectedSection === RepositorySectionTab.Changes
          ? 'changes'
          : 'history',
      commitMessageContainer: null,
    }
  }

  public setFocusHistoryNeeded(): void {
    this.focusHistoryNeeded = true
  }

  public setFocusChangesNeeded(): void {
    this.focusChangesNeeded = true
  }

  public scrollCompareListToTop(): void {
    this.forceCompareListScrollTop = true
    this.compareListScrollTop = 0
    this.forceUpdate()
  }

  private onChangesListScrolled = (scrollTop: number) => {
    this.changesListScrollTop = scrollTop
  }

  private onCompareListScrolled = (scrollTop: number) => {
    this.compareListScrollTop = scrollTop
  }

  private onShowCommitProgress = () => {
    if (!this.props.state.subscribeToCommitOutput) {
      return
    }

    this.props.dispatcher.showPopup({
      type: PopupType.CommitProgress,
      subscribeToCommitOutput: this.props.state.subscribeToCommitOutput,
    })
  }

  private renderChangesSidebar(): React.JSX.Element {
    const tip = this.props.state.branchesState.tip

    let branchName: string | null = null

    if (tip.kind === TipState.Valid) {
      branchName = tip.branch.name
    } else if (tip.kind === TipState.Unborn) {
      branchName = tip.ref
    }

    const localCommitSHAs = this.props.state.localCommitSHAs
    const mostRecentLocalCommitSHA =
      localCommitSHAs.length > 0 ? localCommitSHAs[0] : null
    const mostRecentLocalCommit =
      (mostRecentLocalCommitSHA
        ? this.props.state.commitLookup.get(mostRecentLocalCommitSHA)
        : null) || null

    const availableWidth = this.workspaceListWidth - token.lineWidth

    const scrollTop =
      this.previousSection === RepositorySectionTab.History
        ? this.changesListScrollTop
        : undefined
    this.previousSection = RepositorySectionTab.Changes

    return (
      <ChangesSidebar
        commitMessageContainer={this.state.commitMessageContainer}
        commitIdentityMode={this.props.commitIdentityMode}
        ref={this.changesSidebarRef}
        repository={this.props.repository}
        dispatcher={this.props.dispatcher}
        changes={this.props.state.changesState}
        aheadBehind={this.props.state.aheadBehind}
        branch={branchName}
        commitAuthor={this.props.state.commitAuthor}
        mostRecentLocalCommit={mostRecentLocalCommit}
        issuesStore={this.props.issuesStore}
        availableWidth={availableWidth}
        gitHubUserStore={this.props.gitHubUserStore}
        isCommitting={
          this.props.state.isCommitting ||
          isRepositoryAffectedByAssistedCommit(this.props.repository.path) ||
          isAssistedCommitRepositoryLocked(
            this.props.state.changesState.assistedCommit
          )
        }
        hookProgress={this.props.state.hookProgress}
        onShowCommitProgress={
          this.props.state.subscribeToCommitOutput
            ? this.onShowCommitProgress
            : undefined
        }
        commitToAmend={this.props.state.commitToAmend}
        isPushPullFetchInProgress={this.props.state.isPushPullFetchInProgress}
        focusCommitMessage={this.props.focusCommitMessage}
        askForConfirmationOnDiscardChanges={
          this.props.askForConfirmationOnDiscardChanges
        }
        askForConfirmationOnCommitFilteredChanges={
          this.props.askForConfirmationOnCommitFilteredChanges
        }
        accounts={this.props.accounts}
        isShowingModal={this.props.isShowingModal}
        isShowingFoldout={this.props.isShowingFoldout}
        externalEditorLabel={this.props.externalEditorLabel}
        onOpenInExternalEditor={this.props.onOpenInExternalEditor}
        onChangesListScrolled={this.onChangesListScrolled}
        changesListScrollTop={scrollTop}
        shouldNudgeToCommit={
          this.props.currentTutorialStep === TutorialStep.MakeCommit
        }
        commitSpellcheckEnabled={this.props.commitSpellcheckEnabled}
        showCommitLengthWarning={this.props.showCommitLengthWarning}
        showChangesFilter={this.props.showChangesFilter}
        skipCommitHooks={this.props.skipCommitHooks}
        signOffCommits={this.props.signOffCommits}
        allowEmptyCommit={this.props.allowEmptyCommit}
        onUpdateCommitOptions={this.props.onUpdateCommitOptions}
      />
    )
  }

  private renderCompareSidebar(): React.JSX.Element {
    const { repository, dispatcher, state, aheadBehindStore } = this.props
    const {
      remote,
      compareState,
      branchesState,
      commitSelection: { shas },
      commitLookup,
      localCommitSHAs,
      localTags,
      tagsToPush,
      multiCommitOperationState: mcos,
    } = state
    const { tip } = branchesState
    const currentBranch = tip.kind === TipState.Valid ? tip.branch : null
    const scrollTop =
      this.forceCompareListScrollTop ||
      this.historyBeforeSearch === compareState.commitSHAs ||
      this.previousSection === RepositorySectionTab.Changes
        ? this.compareListScrollTop
        : undefined
    this.historyBeforeSearch = compareState.search?.originalCommitSHAs
    this.previousSection = RepositorySectionTab.History
    this.forceCompareListScrollTop = false

    return (
      <CompareSidebar
        ref={this.compareSidebarRef}
        compact={
          Math.min(this.workspaceListWidth, this.props.sidebarWidth.max) <
          token.fontSize * 24
        }
        repository={repository}
        isLocalRepository={remote === null}
        compareState={compareState}
        selectedCommitShas={shas}
        shasToHighlight={compareState.shasToHighlight}
        currentBranch={currentBranch}
        historyBranches={
          branchesState.historyBranches ?? branchesState.allBranches
        }
        commitLookup={commitLookup}
        localCommitSHAs={localCommitSHAs}
        localTags={localTags}
        dispatcher={dispatcher}
        onRevertCommit={this.onRevertCommit}
        onAmendCommit={this.onAmendCommit}
        onViewCommitOnGitHub={this.props.onViewCommitOnGitHub}
        onCompareListScrolled={this.onCompareListScrolled}
        onCherryPick={this.props.onCherryPick}
        compareListScrollTop={scrollTop}
        tagsToPush={tagsToPush}
        aheadBehindStore={aheadBehindStore}
        isMultiCommitOperationInProgress={mcos !== null}
        isAssistedCommitRepositoryLocked={
          isRepositoryAffectedByAssistedCommit(repository.path) ||
          isAssistedCommitRepositoryLocked(
            this.props.state.changesState.assistedCommit
          )
        }
        askForConfirmationOnCheckoutCommit={
          this.props.askForConfirmationOnCheckoutCommit
        }
        accounts={this.props.accounts}
      />
    )
  }
  private renderSidebarContents(): React.JSX.Element {
    if (this.state.workspace === 'tags')
      return (
        <WorkspaceTags
          tags={this.props.state.localTags}
          onSelect={this.onSelectTag}
        />
      )
    return this.props.state.selectedSection === RepositorySectionTab.Changes
      ? this.renderChangesSidebar()
      : this.renderCompareSidebar()
  }

  private handleSidebarWidthReset = () => {
    this.props.dispatcher.resetSidebarWidth()
  }

  private handleSidebarResize = (width: number) => {
    this.setState({ customListWidth: width })
    this.props.dispatcher.setSidebarWidth(width)
  }

  private renderSidebar(): React.JSX.Element {
    return (
      <div
        className="focus-container repository-sidebar-focus"
        style={{
          display: 'flex',
          minHeight: 0,
          flex: 'none',
          background: token.colorBgContainer,
          borderRight: `${token.lineWidth}px solid ${token.colorBorderSecondary}`,
        }}
        onMouseDown={preserveChildFocus}
        ref={trackFocusWithin(this.onSidebarFocusWithinChanged)}
      >
        <Resizable
          className="repository-workspace-sidebar"
          id="repository-sidebar"
          width={this.workspaceListWidth}
          maximumWidth={this.props.sidebarWidth.max}
          minimumWidth={this.props.sidebarWidth.min}
          onReset={this.handleSidebarWidthReset}
          onResize={this.handleSidebarResize}
          description="仓库侧边栏"
        >
          {this.renderSidebarContents()}
        </Resizable>
      </div>
    )
  }

  private onSidebarFocusWithinChanged = (sidebarHasFocusWithin: boolean) => {
    if (
      sidebarHasFocusWithin === false &&
      this.props.state.selectedSection === RepositorySectionTab.History
    ) {
      this.props.dispatcher.updateCompareForm(this.props.repository, {
        showBranchList: false,
      })
    }
  }

  private renderStashedChangesContent(): React.JSX.Element | null {
    const { changesState } = this.props.state
    const { selection, stashEntry } = changesState

    if (selection.kind !== ChangesSelectionKind.Stash || stashEntry === null) {
      return null
    }

    if (stashEntry.files.kind === StashedChangesLoadStates.Loaded) {
      return (
        <StashDiffViewer
          stashEntry={stashEntry}
          selectedStashedFile={selection.selectedStashedFile}
          stashedFileDiff={selection.selectedStashedFileDiff}
          imageDiffType={this.props.imageDiffType}
          fileListWidth={this.props.stashedFilesWidth}
          repository={this.props.repository}
          dispatcher={this.props.dispatcher}
          askForConfirmationOnDiscardStash={
            this.props.askForConfirmationOnDiscardStash
          }
          showSideBySideDiff={this.props.showSideBySideDiff}
          onOpenSubmodule={this.onOpenSubmodule}
          onChangeImageDiffType={this.onChangeImageDiffType}
          onOpenInExternalEditor={this.props.onOpenInExternalEditor}
        />
      )
    }

    return null
  }

  private renderContentForHistory(): React.JSX.Element {
    const { commitSelection, commitLookup, localCommitSHAs } = this.props.state
    const { changesetData, file, diff, shas, shasInDiff, isContiguous } =
      commitSelection

    const selectedCommits = []
    for (const sha of shas) {
      const commit = commitLookup.get(sha)
      if (commit !== undefined) {
        selectedCommits.push(commit)
      }
    }

    const showDragOverlay = dragAndDropManager.isDragOfTypeInProgress(
      DragType.Commit
    )

    return (
      <SelectedCommits
        repository={this.props.repository}
        dispatcher={this.props.dispatcher}
        selectedCommits={selectedCommits}
        shasInDiff={shasInDiff}
        isContiguous={isContiguous}
        localCommitSHAs={localCommitSHAs}
        changesetData={changesetData}
        selectedFile={file}
        currentDiff={diff}
        commitSummaryWidth={this.props.commitSummaryWidth}
        selectedDiffType={this.props.imageDiffType}
        externalEditorLabel={this.props.externalEditorLabel}
        onOpenInExternalEditor={this.props.onOpenInExternalEditor}
        onViewCommitOnGitHub={this.props.onViewCommitOnGitHub}
        hideWhitespaceInDiff={this.props.hideWhitespaceInHistoryDiff}
        showSideBySideDiff={this.props.showSideBySideDiff}
        onOpenSubmodule={this.onOpenSubmodule}
        onChangeImageDiffType={this.onChangeImageDiffType}
        showDragOverlay={showDragOverlay}
        accounts={this.props.accounts}
      />
    )
  }

  private onTutorialCompletionAnnounced = () => {
    this.props.dispatcher.markTutorialCompletionAsAnnounced(
      this.props.repository
    )
  }

  private renderTutorialPane(): React.JSX.Element {
    if (
      [TutorialStep.AllDone, TutorialStep.Announced].includes(
        this.props.currentTutorialStep
      )
    ) {
      return (
        <TutorialDone
          dispatcher={this.props.dispatcher}
          repository={this.props.repository}
          tutorialCompletionAnnounced={
            this.props.currentTutorialStep === TutorialStep.Announced
          }
          onTutorialCompletionAnnounced={this.onTutorialCompletionAnnounced}
        />
      )
    } else {
      return <TutorialWelcome />
    }
  }

  private renderContentForChanges(): React.JSX.Element | null {
    const { changesState } = this.props.state
    const { workingDirectory, selection } = changesState

    if (selection.kind === ChangesSelectionKind.Stash) {
      return this.renderStashedChangesContent()
    }

    const { selectedFileIDs, diff } = selection

    if (selectedFileIDs.length > 1) {
      return <MultipleSelection count={selectedFileIDs.length} />
    }

    if (workingDirectory.files.length === 0) {
      if (this.props.currentTutorialStep !== TutorialStep.NotApplicable) {
        return this.renderTutorialPane()
      } else {
        return (
          <WorkspaceEmpty
            onNavigate={this.onNavigateWorkspace}
            key={this.props.repository.id}
            repository={this.props.repository}
            dispatcher={this.props.dispatcher}
          />
        )
      }
    } else {
      if (selectedFileIDs.length === 0) {
        return null
      }

      const selectedFile = workingDirectory.findFileWithID(selectedFileIDs[0])

      if (selectedFile === null) {
        return null
      }

      return (
        <Changes
          repository={this.props.repository}
          dispatcher={this.props.dispatcher}
          file={selectedFile}
          manualResolution={changesState.conflictState?.manualResolutions.get(
            selectedFile.path
          )}
          diff={diff}
          isCommitting={
            this.props.state.isCommitting ||
            isRepositoryAffectedByAssistedCommit(this.props.repository.path) ||
            isAssistedCommitRepositoryLocked(
              this.props.state.changesState.assistedCommit
            )
          }
          imageDiffType={this.props.imageDiffType}
          hideWhitespaceInDiff={this.props.hideWhitespaceInChangesDiff}
          showSideBySideDiff={this.props.showSideBySideDiff}
          showDiffCheckMarks={this.props.showDiffCheckMarks}
          onOpenSubmodule={this.onOpenSubmodule}
          onChangeImageDiffType={this.onChangeImageDiffType}
          askForConfirmationOnDiscardChanges={
            this.props.askForConfirmationOnDiscardChanges
          }
        />
      )
    }
  }

  private onOpenSubmodule = (fullPath: string) => {
    this.props.dispatcher.incrementMetric('openSubmoduleFromDiffCount')
    this.props.dispatcher.openOrAddRepository(fullPath)
  }

  private onChangeImageDiffType = (imageDiffType: ImageDiffType) => {
    this.props.dispatcher.changeImageDiffType(imageDiffType)
  }

  private renderContent(): React.JSX.Element | null {
    const selectedSection = this.props.state.selectedSection
    if (selectedSection === RepositorySectionTab.Changes) {
      return this.renderContentForChanges()
    } else if (selectedSection === RepositorySectionTab.History) {
      return this.renderContentForHistory()
    } else {
      return assertNever(selectedSection, 'Unknown repository section')
    }
  }
  public render() {
    const workspace = this.state.workspace
    const compact = this.props.branchSidebarWidth.max === 0
    return (
      <UiView className="repository-view" id="repository">
        <Flex
          className="repository-workspace"
          vertical={true}
          style={{ flex: 1, minWidth: 0, minHeight: 0 }}
        >
          {compact && this.renderWorkspaceNavigation()}
          <Flex
            className="workspace-panes"
            style={{ flex: 1, minWidth: 0, minHeight: 0 }}
          >
            <BranchSidebar
              repository={this.props.repository}
              repositoryState={this.props.state}
              dispatcher={this.props.dispatcher}
              width={this.props.branchSidebarWidth}
              workspaceNavigation={this.renderWorkspaceNavigation()}
              onShowHistory={() => this.setState({ workspace: 'history' })}
            />
            {workspace === 'files' ? (
              <RepositoryFiles
                key={this.props.repository.path}
                repository={this.props.repository}
                files={this.props.state.changesState.workingDirectory.files}
                manualResolutions={
                  this.props.state.changesState.conflictState?.manualResolutions
                }
                dispatcher={this.props.dispatcher}
                width={this.workspaceListWidth}
              />
            ) : (
              <>
                {this.renderSidebar()}
                <Flex
                  className="workspace-main-panel"
                  vertical={true}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    minHeight: 0,
                    overflowY: 'auto',
                  }}
                >
                  <Flex
                    className="workspace-content"
                    style={{
                      flex: 1,
                      minWidth: 0,
                      minHeight: workspace === 'changes' ? 'min-content' : 0,
                    }}
                  >
                    {this.renderContent()}
                  </Flex>
                  {workspace === 'changes' && (
                    <div
                      className="workspace-commit-editor"
                      ref={this.onCommitMessageContainer}
                      style={{ flex: 'none' }}
                    />
                  )}
                </Flex>
              </>
            )}
            {this.maybeRenderTutorialPanel()}
          </Flex>
        </Flex>
      </UiView>
    )
  }

  private onRevertCommit = (commit: Commit) => {
    this.props.dispatcher.revertCommit(this.props.repository, commit)
  }

  private onAmendCommit = (commit: Commit, isLocalCommit: boolean) => {
    this.props.dispatcher.startAmendingRepository(
      this.props.repository,
      commit,
      isLocalCommit
    )
  }

  public componentDidMount() {
    window.addEventListener('keydown', this.onGlobalKeyDown)
  }

  public componentWillUnmount() {
    window.removeEventListener('keydown', this.onGlobalKeyDown)
  }

  public componentDidUpdate(previousProps: IRepositoryViewProps): void {
    if (
      previousProps.state.selectedSection !==
        this.props.state.selectedSection &&
      this.state.workspace !== 'tags'
    ) {
      const workspace =
        this.props.state.selectedSection === RepositorySectionTab.Changes
          ? 'changes'
          : 'history'
      if (workspace !== this.state.workspace) this.setState({ workspace })
    }
    if (this.focusChangesNeeded) {
      this.focusChangesNeeded = false
      this.changesSidebarRef.current?.focus()
    }

    if (this.focusHistoryNeeded) {
      this.focusHistoryNeeded = false
      this.compareSidebarRef.current?.focusHistory()
    }
  }

  private onGlobalKeyDown = (event: KeyboardEvent) => {
    if (event.defaultPrevented) {
      return
    }

    if (this.props.isShowingModal || this.props.isShowingFoldout) {
      return
    }

    // Toggle tab selection on Ctrl+Tab. Note that we don't care
    // about the shift key here, we can get away with that as long
    // as there's only two tabs.
    if (event.ctrlKey && event.key === 'Tab') {
      this.changeTab()
      event.preventDefault()
    }
  }

  private changeTab() {
    const section =
      this.props.state.selectedSection === RepositorySectionTab.History
        ? RepositorySectionTab.Changes
        : RepositorySectionTab.History

    this.props.dispatcher.changeRepositorySection(
      this.props.repository,
      section
    )
  }

  private maybeRenderTutorialPanel(): React.JSX.Element | null {
    if (isValidTutorialStep(this.props.currentTutorialStep)) {
      return (
        <TutorialPanel
          dispatcher={this.props.dispatcher}
          repository={this.props.repository}
          resolvedExternalEditor={this.props.resolvedExternalEditor}
          currentTutorialStep={this.props.currentTutorialStep}
          onExitTutorial={this.props.onExitTutorial}
        />
      )
    }
    return null
  }
}

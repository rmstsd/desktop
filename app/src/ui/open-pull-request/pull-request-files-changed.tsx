import * as React from 'react'
import { Flex } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import { IDiff, ImageDiffType } from '../../models/diff'
import { Repository } from '../../models/repository'
import { CommittedFileChange } from '../../models/status'
import { SeamlessDiffSwitcher } from '../diff/seamless-diff-switcher'
import { Dispatcher } from '../dispatcher'
import { Resizable } from '../resizable'
import { FileList } from '../history/file-list'
import { showCommittedFileMenu } from '../history/committed-file-menu'
import { IConstrainedValue } from '../../lib/app-state'
import { clamp } from '../../lib/clamp'
import { createCommitURL } from '../../lib/commit-url'
import { DiffOptions } from '../diff/diff-options'

interface IPullRequestFilesChangedProps {
  readonly repository: Repository
  readonly dispatcher: Dispatcher

  /** The file whose diff should be displayed. */
  readonly selectedFile: CommittedFileChange | null

  /** The files changed in the pull request. */
  readonly files: ReadonlyArray<CommittedFileChange>

  /** The diff that should be rendered */
  readonly diff: IDiff | null

  /** The type of image diff to display. */
  readonly imageDiffType: ImageDiffType

  /** Whether we should display side by side diffs. */
  readonly showSideBySideDiff: boolean

  /** Whether we should hide whitespace in diff. */
  readonly hideWhitespaceInDiff: boolean

  /** Label for selected external editor */
  readonly externalEditorLabel?: string

  /** Width to use for the files list pane */
  readonly fileListWidth: IConstrainedValue

  /** If the latest commit of the pull request is not local, this will contain
   * it's SHA  */
  readonly nonLocalCommitSHA: string | null

  /**
   * Callback to open a selected file using the configured external editor
   *
   * @param fullPath The full path to the file on disk
   */
  readonly onOpenInExternalEditor: (fullPath: string) => void
}

interface IPullRequestFilesChangedState {
  readonly showSideBySideDiff: boolean
}

/**
 * A component for viewing the file changes for a pull request.
 */
export class PullRequestFilesChanged extends React.Component<
  IPullRequestFilesChangedProps,
  IPullRequestFilesChangedState
> {
  public constructor(props: IPullRequestFilesChangedProps) {
    super(props)

    this.state = { showSideBySideDiff: props.showSideBySideDiff }
  }

  /** Called when the user changes the hide whitespace in diffs setting. */
  private onHideWhitespaceInDiffChanged = (hideWhitespaceInDiff: boolean) => {
    const { selectedFile } = this.props
    return this.props.dispatcher.onHideWhitespaceInPullRequestDiffChanged(
      hideWhitespaceInDiff,
      this.props.repository,
      selectedFile
    )
  }

  private onShowSideBySideDiffChanged = (showSideBySideDiff: boolean) => {
    this.setState({ showSideBySideDiff })
  }

  /**
   * Called when the user is viewing an image diff and requests
   * to change the diff presentation mode.
   */
  private onChangeImageDiffType = (imageDiffType: ImageDiffType) => {
    this.props.dispatcher.changeImageDiffType(imageDiffType)
  }

  private onFileListResize = (width: number) => {
    this.props.dispatcher.setPullRequestFileListWidth(width)
  }

  private onFileListSizeReset = () => {
    this.props.dispatcher.resetPullRequestFileListWidth()
  }

  private onViewOnGitHub = (file: CommittedFileChange) => {
    const { nonLocalCommitSHA, repository, dispatcher } = this.props
    const { gitHubRepository } = repository

    if (gitHubRepository === null || nonLocalCommitSHA === null) {
      return
    }

    const commitURL = createCommitURL(
      gitHubRepository,
      nonLocalCommitSHA,
      file.path
    )

    if (commitURL === null) {
      return
    }

    dispatcher.openInBrowser(commitURL)
  }

  private onFileContextMenu = (
    file: CommittedFileChange,
    event: React.MouseEvent<HTMLDivElement>
  ) => {
    const { repository, dispatcher, externalEditorLabel, nonLocalCommitSHA } =
      this.props
    showCommittedFileMenu(event, {
      repository,
      dispatcher,
      externalEditorLabel,
      path: file.path,
      openInEditor: fullPath => dispatcher.openInExternalEditor(fullPath),
      viewOnGitHub:
        nonLocalCommitSHA !== null
          ? () => this.onViewOnGitHub(file)
          : undefined,
    })
  }

  private onFileSelected = (file: CommittedFileChange) => {
    this.props.dispatcher.changePullRequestFileSelection(
      this.props.repository,
      file
    )
  }

  private onRowDoubleClick = (row: number) => {
    const files = this.props.files
    const file = files[row]

    this.props.onOpenInExternalEditor(file.path)
  }

  private renderHeader() {
    const { hideWhitespaceInDiff } = this.props
    const { showSideBySideDiff } = this.state
    return (
      <Flex
        className="files-changed-header"
        align="center"
        wrap={true}
        gap={token.marginXS}
        style={{ flex: 'none', minWidth: 0, padding: token.paddingSM }}
      >
        <div className="commits-displayed">显示所有提交的更改</div>
        <DiffOptions
          isInteractiveDiff={false}
          hideWhitespaceChanges={hideWhitespaceInDiff}
          onHideWhitespaceChangesChanged={this.onHideWhitespaceInDiffChanged}
          showSideBySideDiff={showSideBySideDiff}
          onShowSideBySideDiffChanged={this.onShowSideBySideDiffChanged}
        />
      </Flex>
    )
  }

  private renderFileList() {
    const { files, selectedFile, fileListWidth } = this.props

    return (
      <Resizable
        className="pull-request-file-list-pane"
        width={fileListWidth.value}
        minimumWidth={fileListWidth.min}
        maximumWidth={fileListWidth.max}
        onResize={this.onFileListResize}
        onReset={this.onFileListSizeReset}
        description="Pull request file list"
      >
        <FileList
          files={files}
          onSelectedFileChanged={this.onFileSelected}
          selectedFile={selectedFile}
          availableWidth={clamp(fileListWidth)}
          onContextMenu={this.onFileContextMenu}
          onRowDoubleClick={this.onRowDoubleClick}
        />
      </Resizable>
    )
  }

  private renderDiff() {
    const { selectedFile } = this.props

    if (selectedFile === null) {
      return
    }

    const { diff, repository, imageDiffType, hideWhitespaceInDiff } = this.props

    const { showSideBySideDiff } = this.state

    return (
      <SeamlessDiffSwitcher
        repository={repository}
        imageDiffType={imageDiffType}
        file={selectedFile}
        diff={diff}
        readOnly={true}
        hideWhitespaceInDiff={hideWhitespaceInDiff}
        showSideBySideDiff={showSideBySideDiff}
        showDiffCheckMarks={false}
        onChangeImageDiffType={this.onChangeImageDiffType}
      />
    )
  }

  public render() {
    return (
      <div className="pull-request-files-changed">
        {this.renderHeader()}
        <div className="files-diff-viewer">
          {this.renderFileList()}
          {this.renderDiff()}
        </div>
      </div>
    )
  }
}

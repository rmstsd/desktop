import { Flex, Tooltip } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import * as React from 'react'

import { Repository } from '../../models/repository'
import { CommittedFileChange } from '../../models/status'
import { Commit } from '../../models/commit'
import { IDiff, ImageDiffType } from '../../models/diff'

import { encodePathAsUrl } from '../../lib/path'

import { showCommittedFileMenu } from './committed-file-menu'
import { ThrottledScheduler } from '../lib/throttled-scheduler'

import { Dispatcher } from '../dispatcher'
import { Resizable } from '../resizable'

import { FileList } from './file-list'
import { FileTreeToggle, getTreeView, setTreeView } from '../lib/file-tree'

import { SeamlessDiffSwitcher } from '../diff/seamless-diff-switcher'
import { IChangesetData } from '../../lib/git'
import { IConstrainedValue } from '../../lib/app-state'
import { clamp } from '../../lib/clamp'
import { UnreachableCommitsTab } from './unreachable-commits-dialog'
import { ExpandableCommitSummary } from './expandable-commit-summary'
import { DiffHeader } from '../diff/diff-header'
import { Account } from '../../models/account'

interface ISelectedCommitsProps {
  readonly repository: Repository
  readonly dispatcher: Dispatcher
  readonly selectedCommits: ReadonlyArray<Commit>
  readonly shasInDiff: ReadonlyArray<string>
  readonly localCommitSHAs: ReadonlyArray<string>
  readonly changesetData: IChangesetData
  readonly selectedFile: CommittedFileChange | null
  readonly currentDiff: IDiff | null
  readonly commitSummaryWidth: IConstrainedValue
  readonly selectedDiffType: ImageDiffType
  /** The name of the currently selected external editor */
  readonly externalEditorLabel?: string

  /**
   * Called to open a file using the user's configured applications
   *
   * @param path The path of the file relative to the root of the repository
   */
  readonly onOpenInExternalEditor: (path: string) => void
  readonly onViewCommitOnGitHub: (SHA: string, filePath?: string) => void
  readonly hideWhitespaceInDiff: boolean

  /** Whether we should display side by side diffs. */
  readonly showSideBySideDiff: boolean

  /** Called when the user requests to open a submodule. */
  readonly onOpenSubmodule: (fullPath: string) => void

  /**
   * Called when the user is viewing an image diff and requests
   * to change the diff presentation mode.
   */
  readonly onChangeImageDiffType: (type: ImageDiffType) => void

  /** Whether or not to show the drag overlay */
  readonly showDragOverlay: boolean

  /** Whether or not the selection of commits is contiguous */
  readonly isContiguous: boolean

  readonly accounts: ReadonlyArray<Account>
}

interface ISelectedCommitsState {
  readonly treeView: boolean
}

/** The History component. Contains the commit list, commit summary, and diff. */
export class SelectedCommits extends React.Component<
  ISelectedCommitsProps,
  ISelectedCommitsState
> {
  private readonly loadChangedFilesScheduler = new ThrottledScheduler(200)

  public constructor(props: ISelectedCommitsProps) {
    super(props)

    this.state = {
      treeView: getTreeView(),
    }
  }

  private onFileSelected = (file: CommittedFileChange) => {
    this.props.dispatcher.changeFileSelection(this.props.repository, file)
  }

  private onRowDoubleClick = (row: number) => {
    const files = this.props.changesetData.files
    const file = files[row]

    this.props.onOpenInExternalEditor(file.path)
  }

  public componentWillUnmount() {
    this.loadChangedFilesScheduler.clear()
  }

  private renderDiff() {
    const file = this.props.selectedFile
    const diff = this.props.currentDiff

    if (file == null) {
      // don't show both 'empty' messages
      const message =
        this.props.changesetData.files.length === 0 ? '' : '未选择文件'

      return (
        <div className="panel blankslate history-diff-placeholder" id="diff">
          {message}
        </div>
      )
    }

    return (
      <div
        className="diff-container commit-diff-panel"
        style={{
          borderLeft: `${token.lineWidth}px solid ${token.colorBorderSecondary}`,
          overflowY: 'auto',
        }}
      >
        {this.renderDiffHeader()}
        <SeamlessDiffSwitcher
          repository={this.props.repository}
          imageDiffType={this.props.selectedDiffType}
          file={file}
          diff={diff}
          readOnly
          hideWhitespaceInDiff={this.props.hideWhitespaceInDiff}
          showDiffCheckMarks={false}
          showSideBySideDiff={this.props.showSideBySideDiff}
          onChangeImageDiffType={this.props.onChangeImageDiffType}
          onOpenSubmodule={this.props.onOpenSubmodule}
        />
      </div>
    )
  }

  private renderDiffHeader() {
    const { selectedFile } = this.props
    if (selectedFile === null) {
      return null
    }

    const { path, status } = selectedFile

    return (
      <DiffHeader
        isInteractiveDiff={false}
        diff={this.props.currentDiff}
        path={path}
        status={status}
        showSideBySideDiff={this.props.showSideBySideDiff}
        onShowSideBySideDiffChanged={this.onShowSideBySideDiffChanged}
        hideWhitespaceInDiff={this.props.hideWhitespaceInDiff}
        onHideWhitespaceInDiffChanged={this.onHideWhitespaceInDiffChanged}
      />
    )
  }

  private renderCommitSummary(commits: ReadonlyArray<Commit>) {
    return (
      <ExpandableCommitSummary
        selectedCommits={commits}
        shasInDiff={this.props.shasInDiff}
        changesetData={this.props.changesetData}
        repository={this.props.repository}
        onHighlightShas={this.onHighlightShas}
        showUnreachableCommits={this.showUnreachableCommits}
        accounts={this.props.accounts}
      />
    )
  }

  private showUnreachableCommits = (selectedTab: UnreachableCommitsTab) => {
    this.props.dispatcher.showUnreachableCommits(selectedTab)
  }

  private onHighlightShas = (shasToHighlight: ReadonlyArray<string>) => {
    this.props.dispatcher.updateShasToHighlight(
      this.props.repository,
      shasToHighlight
    )
  }

  private onHideWhitespaceInDiffChanged = (hideWhitespaceInDiff: boolean) => {
    return this.props.dispatcher.onHideWhitespaceInHistoryDiffChanged(
      hideWhitespaceInDiff,
      this.props.repository,
      this.props.selectedFile as CommittedFileChange
    )
  }

  private onShowSideBySideDiffChanged = (showSideBySideDiff: boolean) => {
    this.props.dispatcher.onShowSideBySideDiffChanged(showSideBySideDiff)
  }

  private onCommitSummaryReset = () => {
    this.props.dispatcher.resetCommitSummaryWidth()
  }

  private onCommitSummaryResize = (width: number) => {
    this.props.dispatcher.setCommitSummaryWidth(width)
  }

  private onToggleTreeView = () => {
    const treeView = !this.state.treeView
    setTreeView(treeView)
    this.setState({ treeView })
  }

  private renderFileList() {
    const files = this.props.changesetData.files
    if (files.length === 0) {
      return (
        <div className="fill-window commit-files-empty-state">
          此提交未更改任何文件
        </div>
      )
    }

    // -1 for right hand side border
    const availableWidth = clamp(this.props.commitSummaryWidth) - 1

    return (
      <>
        {this.renderFileHeader(availableWidth)}
        <FileList
          key={
            this.state.treeView
              ? this.props.selectedCommits.map(c => c.sha).join(',')
              : undefined
          }
          treeView={this.state.treeView}
          files={files}
          onSelectedFileChanged={this.onFileSelected}
          selectedFile={this.props.selectedFile}
          availableWidth={availableWidth}
          onContextMenu={this.onContextMenu}
          onDirectoryContextMenu={this.onDirectoryContextMenu}
          onRowDoubleClick={this.onRowDoubleClick}
        />
      </>
    )
  }

  private renderFileHeader(availableWidth: number) {
    const fileCount = this.props.changesetData.files.length
    const label = `共 ${fileCount} 个已更改文件`
    const compact = availableWidth < 215
    return (
      <Flex
        className="file-list-header"
        align="center"
        justify="center"
        gap={token.marginXXS}
        style={{
          flex: 'none',
          paddingInline: token.paddingXS,
          paddingBlock: token.paddingXXS,
          borderBottom: `${token.lineWidth}px solid ${token.colorBorderSecondary}`,
          color: token.colorTextSecondary,
        }}
      >
        {availableWidth >= 130 && (
          <Tooltip title={compact ? label : null}>
            <span className="file-count">{compact ? fileCount : label}</span>
          </Tooltip>
        )}
        <FileTreeToggle
          treeView={this.state.treeView}
          onToggle={this.onToggleTreeView}
        />
      </Flex>
    )
  }

  public render() {
    const { selectedCommits, isContiguous } = this.props

    if (selectedCommits.length > 1 && !isContiguous) {
      return this.renderMultipleCommitsBlankSlate()
    }

    if (selectedCommits.length === 0) {
      return <NoCommitSelected />
    }

    const { commitSummaryWidth } = this.props

    return (
      <div id="history" className="selected-commits-panel">
        {this.renderCommitSummary(selectedCommits)}
        <div className="commit-details">
          <Resizable
            className="commit-files-pane"
            width={commitSummaryWidth.value}
            minimumWidth={commitSummaryWidth.min}
            maximumWidth={commitSummaryWidth.max}
            onResize={this.onCommitSummaryResize}
            onReset={this.onCommitSummaryReset}
            description="所选提交的文件列表"
          >
            {this.renderFileList()}
          </Resizable>
          {this.renderDiff()}
        </div>
        {this.renderDragOverlay()}
      </div>
    )
  }

  private renderDragOverlay(): React.JSX.Element | null {
    if (!this.props.showDragOverlay) {
      return null
    }

    return (
      <div id="drag-overlay-background" className="commit-drag-overlay"></div>
    )
  }

  private renderMultipleCommitsBlankSlate(): React.JSX.Element {
    const BlankSlateImage = encodePathAsUrl(
      __dirname,
      'static/empty-no-commit.svg'
    )

    return (
      <div
        id="multiple-commits-selected"
        className="blankslate noncontiguous-commit-selection"
      >
        <div className="panel blankslate commit-selection-warning">
          <img src={BlankSlateImage} className="blankslate-image" alt="" />
          <div className="commit-selection-guidance">
            <p>所选的提交不连续，无法显示差异。</p>
            <div className="commit-selection-suggestions-title">
              你可以尝试以下操作。
            </div>
            <ul>
              <li>选择单个提交或一组连续的提交来查看差异。</li>
              <li>将提交拖到分支菜单中，拣选到目标分支。</li>
              <li>拖动提交以压缩或重新排序。</li>
              <li>右键单击所选提交以查看更多选项。</li>
            </ul>
          </div>
        </div>
        {this.renderDragOverlay()}
      </div>
    )
  }

  private get publishedCommitSHA() {
    const { selectedCommits, localCommitSHAs } = this.props
    return selectedCommits.length === 1 &&
      !localCommitSHAs.includes(selectedCommits[0].sha)
      ? selectedCommits[0].sha
      : undefined
  }

  private onDirectoryContextMenu = (
    path: string,
    event: React.MouseEvent<HTMLDivElement>
  ) => {
    event.stopPropagation()
    const {
      repository,
      dispatcher,
      externalEditorLabel,
      onOpenInExternalEditor,
    } = this.props
    const sha = this.publishedCommitSHA
    const baseURL = repository.gitHubRepository?.htmlURL
    // 目录链接指向提交的文件树，文件链接则定位到提交差异。
    const folder = path.split('/').map(encodeURIComponent).join('/')
    showCommittedFileMenu(event, {
      repository,
      dispatcher,
      externalEditorLabel,
      path,
      isDirectory: true,
      openInEditor: () => onOpenInExternalEditor(path),
      viewOnGitHub:
        sha && baseURL
          ? () => dispatcher.openInBrowser(`${baseURL}/tree/${sha}/${folder}`)
          : undefined,
    })
  }

  private onContextMenu = (
    file: CommittedFileChange,
    event: React.MouseEvent<HTMLDivElement>
  ) => {
    const {
      repository,
      dispatcher,
      externalEditorLabel,
      onOpenInExternalEditor,
      onViewCommitOnGitHub,
    } = this.props
    const sha = this.publishedCommitSHA
    showCommittedFileMenu(event, {
      repository,
      dispatcher,
      externalEditorLabel,
      path: file.path,
      openInEditor: () => onOpenInExternalEditor(file.path),
      viewOnGitHub: sha ? () => onViewCommitOnGitHub(sha, file.path) : undefined,
    })
  }
}

function NoCommitSelected() {
  const BlankSlateImage = encodePathAsUrl(
    __dirname,
    'static/empty-no-commit.svg'
  )

  return (
    <div className="panel blankslate commit-selection-empty-state">
      <img src={BlankSlateImage} className="blankslate-image" alt="" />
      未选择提交
    </div>
  )
}

import { Alert, Button, Flex, Form, Spin, Tooltip, Typography } from 'antd'
import { desktopToken as token } from '../../lib/antd-theme'
import { ModalHost } from '../../window/modal-host'
import { x as closeIcon } from '../../octicons/octicons.generated'

import { check as checkIcon } from '../../octicons/octicons.generated'
import { Octicon } from '../../octicons'
import * as React from 'react'

import { Dispatcher } from '../../dispatcher'
import { sendNonFatalException } from '../../../lib/helpers/non-fatal-exception'
import { Repository } from '../../../models/repository'
import {
  WorkingDirectoryStatus,
  WorkingDirectoryFileChange,
} from '../../../models/status'
import {
  isConflictedFile,
  getResolvedFiles,
  getConflictedFiles,
  getUnmergedFiles,
} from '../../../lib/status'
import {
  renderUnmergedFile,
  renderUnmergedFilesSummary,
  renderShellLink,
  renderAllResolved,
} from '../../lib/conflicts'
import { ManualConflictResolution } from '../../../models/manual-conflict-resolution'
import { ConflictFileList } from './conflict-file-list'

interface IConflictsDialogProps {
  readonly dispatcher: Dispatcher
  readonly repository: Repository
  readonly workingDirectory: WorkingDirectoryStatus
  readonly userHasResolvedConflicts?: boolean
  readonly resolvedExternalEditor: string | null
  /* Depending on the operation, we may only know one our or their branch */
  readonly ourBranch?: string
  readonly theirBranch?: string
  readonly manualResolutions: Map<string, ManualConflictResolution>
  readonly headerTitle: string | React.JSX.Element
  readonly submitButton: string
  readonly abortButton: string
  readonly onSubmit: () => Promise<void>
  readonly onAbort: () => Promise<void>
  readonly onDismissed: () => void
  readonly openFileInExternalEditor: (path: string) => void
  readonly openRepositoryInShell: (repository: Repository) => void
  readonly someConflictsHaveBeenResolved?: () => void
}

interface IConflictsDialogState {
  readonly isCommitting: boolean
  readonly isAborting: boolean
  readonly isFileResolutionOptionsMenuOpen: boolean
}

/**
 * Modal to tell the user their encountered conflicts
 * - To be used generically with conflicts encountered by numerous operations
 *   such as merging, rebasing, cherry-picking, squashing, reordering, etc.
 */
export class ConflictsDialog extends React.Component<
  IConflictsDialogProps,
  IConflictsDialogState
> {
  /** Tracks whether we've ever seen resolved files, for the "undone" banner */
  private hasSeenResolvedFiles = false

  public constructor(props: IConflictsDialogProps) {
    super(props)
    this.state = {
      isCommitting: false,
      isAborting: false,
      isFileResolutionOptionsMenuOpen: false,
    }
  }

  /**
   *  Provides us ability to track if user has resolved at least one conflict in
   *  this operation
   */
  public componentWillUnmount() {
    const {
      workingDirectory,
      userHasResolvedConflicts,
      manualResolutions,
      someConflictsHaveBeenResolved,
    } = this.props

    // skip this work once we know conflicts have been resolved
    if (
      userHasResolvedConflicts ||
      someConflictsHaveBeenResolved === undefined
    ) {
      return
    }

    const resolvedConflicts = getResolvedFiles(
      workingDirectory,
      manualResolutions
    )

    if (resolvedConflicts.length > 0) {
      someConflictsHaveBeenResolved()
    }
  }

  /**
   *  Invokes submit callback and dismisses modal
   */
  private onSubmit = async () => {
    this.setState({ isCommitting: true })
    try {
      await this.props.onSubmit()
    } catch (e) {
      this.setState({ isCommitting: false })
      const error = e instanceof Error ? e : new Error(String(e))
      log.error('ConflictsDialog: onSubmit failed', error)
      sendNonFatalException('multiCommitOperation', error)
    }
  }

  /**
   *  Invokes abort callback and dismisses modal
   */
  private onAbort = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault()

    this.setState({ isAborting: true })
    try {
      await this.props.onAbort()
    } catch (e) {
      const error = e instanceof Error ? e : new Error(String(e))
      log.error('ConflictsDialog: onAbort failed', error)
      sendNonFatalException('multiCommitOperation', error)
    } finally {
      this.setState({ isAborting: false })
    }
  }

  private openThisRepositoryInShell = () =>
    this.props.openRepositoryInShell(this.props.repository)

  private setIsFileResolutionOptionsMenuOpen = (
    isFileResolutionOptionsMenuOpen: boolean
  ) => {
    this.setState({ isFileResolutionOptionsMenuOpen })
  }

  /**
   *  Renders the list of conflicts in the dialog
   */
  private renderUnmergedFiles(
    files: ReadonlyArray<WorkingDirectoryFileChange>
  ) {
    return (
      <ConflictFileList
        className="unmerged-file-statuses"
        rowCount={files.length}
        rowRenderer={index => {
          const f = files[index]
          if (isConflictedFile(f.status)) {
            return renderUnmergedFile({
              path: f.path,
              status: f.status,
              resolvedExternalEditor: this.props.resolvedExternalEditor,
              openFileInExternalEditor: this.props.openFileInExternalEditor,
              repository: this.props.repository,
              dispatcher: this.props.dispatcher,
              manualResolution: this.props.manualResolutions.get(f.path),
              ourBranch: this.props.ourBranch,
              theirBranch: this.props.theirBranch,
              isFileResolutionOptionsMenuOpen:
                this.state.isFileResolutionOptionsMenuOpen,
              setIsFileResolutionOptionsMenuOpen:
                this.setIsFileResolutionOptionsMenuOpen,
              isFirstConflictedFile: index === 0,
            })
          }
          return null
        }}
      />
    )
  }

  private renderContent(
    unmergedFiles: ReadonlyArray<WorkingDirectoryFileChange>,
    conflictedFilesCount: number
  ): React.JSX.Element {
    if (unmergedFiles.length === 0) {
      return renderAllResolved()
    }

    return (
      <>
        {renderUnmergedFilesSummary(conflictedFilesCount)}
        {this.renderUnmergedFiles(unmergedFiles)}
        {renderShellLink(this.openThisRepositoryInShell)}
      </>
    )
  }

  /**
   * Renders the banner based on count of resolved files.
   *
   * Always shows the resolved count when there are resolved files. If the
   * count drops to 0 after having been non-zero, shows the "undone" banner.
   */
  public renderBanner(conflictedFilesCount: number) {
    const { workingDirectory, manualResolutions } = this.props
    const countResolved = getResolvedFiles(
      workingDirectory,
      manualResolutions
    ).length

    if (countResolved > 0) {
      this.hasSeenResolvedFiles = true
    }

    if (countResolved === 0 && !this.hasSeenResolvedFiles) {
      return
    }

    const message =
      countResolved === 0
        ? '已撤销所有冲突解决操作。'
        : conflictedFilesCount === 0
          ? '所有文件的冲突均已解决。'
          : `已解决 ${countResolved} 个文件的冲突。`

    return (
      <Alert
        type="success"
        className="dialog-banner dialog-success"
        showIcon
        icon={<Octicon symbol={checkIcon} />}
        title={message}
      />
    )
  }

  public render() {
    const {
      workingDirectory,
      manualResolutions,
      headerTitle,
      submitButton,
      abortButton,
    } = this.props

    const unmergedFiles = getUnmergedFiles(this.props.workingDirectory)
    const conflictedFiles = getConflictedFiles(
      workingDirectory,
      manualResolutions
    )

    const tooltipString =
      conflictedFiles.length > 0 ? '请先解决所有冲突再继续' : undefined

    return (
      <ModalHost
        id="conflicts-dialog"
        onDismissed={this.props.onDismissed}
        onSubmit={this.onSubmit}
        dismissDisabled={this.state.isCommitting}
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Flex
              className="dialog-header"
              align="center"
              gap={token.marginXS}
              style={{ padding: `${token.paddingSM}px ${token.paddingLG}px` }}
            >
              <Typography.Title
                level={5}
                id={headingId}
                style={{ margin: 0, flex: 1 }}
              >
                {headerTitle}
              </Typography.Title>
              {this.state.isCommitting && <Spin size="small" />}
              {!this.state.isCommitting && (
                <Button
                  type="text"
                  size="small"
                  className="close"
                  title="关闭"
                  onClick={dismiss}
                  icon={<Octicon symbol={closeIcon} />}
                />
              )}
            </Flex>
            <Form layout="vertical" onFinish={() => submit()} onReset={dismiss}>
              <fieldset
                disabled={this.state.isCommitting}
                style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}
              >
                {this.renderBanner(conflictedFiles.length)}
                <Flex
                  vertical
                  gap={token.marginSM}
                  style={{
                    padding: token.paddingLG,
                    paddingTop: token.paddingXS,
                    overflow: 'auto',
                  }}
                >
                  {this.renderContent(unmergedFiles, conflictedFiles.length)}
                </Flex>
                <Flex
                  justify="end"
                  align="center"
                  gap={token.marginXS}
                  wrap
                  style={{
                    padding: `${token.paddingSM}px ${token.paddingLG}px`,
                    background: token.colorBgLayout,
                    borderTop: `1px solid ${token.colorBorderSecondary}`,
                  }}
                >
                  <Button
                    htmlType="reset"
                    disabled={this.state.isAborting}
                    onClickCapture={this.onAbort}
                  >
                    {abortButton}
                  </Button>
                  <Tooltip mouseEnterDelay={0.4} title={tooltipString}>
                    <Button
                      type="primary"
                      htmlType="submit"
                      disabled={conflictedFiles.length > 0}
                    >
                      {submitButton}
                    </Button>
                  </Tooltip>
                </Flex>
              </fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }
}

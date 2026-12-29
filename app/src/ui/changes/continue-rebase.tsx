import { Button } from '../lib/antd-ui/button'
import { Tooltip } from '../lib/antd-ui/tooltip'
import { Spinner } from '../lib/antd-ui/spinner'
import * as React from 'react'

import { RebaseConflictState } from '../../lib/app-state'
import { Dispatcher } from '../dispatcher'
import { Repository } from '../../models/repository'
import { WorkingDirectoryStatus } from '../../models/status'
import { getConflictedFiles } from '../../lib/status'
import { MultiCommitOperationKind } from '../../models/multi-commit-operation'

interface IContinueRebaseProps {
  readonly dispatcher: Dispatcher
  readonly repository: Repository
  readonly workingDirectory: WorkingDirectoryStatus
  readonly rebaseConflictState: RebaseConflictState
  readonly isCommitting: boolean
  readonly hasUntrackedChanges: boolean
}

export class ContinueRebase extends React.Component<IContinueRebaseProps, {}> {
  private onSubmit = async () => {
    const { rebaseConflictState } = this.props

    await this.props.dispatcher.continueRebase(
      MultiCommitOperationKind.Rebase,
      this.props.repository,
      this.props.workingDirectory,
      rebaseConflictState
    )
  }

  public render() {
    const { manualResolutions } = this.props.rebaseConflictState

    let canCommit = true
    let tooltip = '继续变基'

    const conflictedFilesCount = getConflictedFiles(
      this.props.workingDirectory,
      manualResolutions
    ).length

    if (conflictedFilesCount > 0) {
      tooltip = '请先解决所有冲突，然后继续'
      canCommit = false
    }

    const buttonEnabled = canCommit && !this.props.isCommitting

    const loading = this.props.isCommitting ? (
      <Spinner size="sm" color="current" />
    ) : undefined

    const warnAboutUntrackedFiles = this.props.hasUntrackedChanges ? (
      <div className="warning-untracked-files">
        未跟踪的文件不会包含在提交中
      </div>
    ) : undefined

    return (
      <div id="continue-rebase" className="continue-rebase-actions">
        <Tooltip delay={400} isDisabled={!tooltip}>
          <Button
            variant="primary"
            className="button-component commit-button"
            type="submit"
            isDisabled={!buttonEnabled}
            render={props => (
              <button {...props} onClickCapture={this.onSubmit} />
            )}
          >
            {loading}
            <span>{loading !== undefined ? '正在变基…' : '继续变基'}</span>
          </Button>
          <Tooltip.Content>{tooltip}</Tooltip.Content>
        </Tooltip>

        {warnAboutUntrackedFiles}
      </div>
    )
  }
}

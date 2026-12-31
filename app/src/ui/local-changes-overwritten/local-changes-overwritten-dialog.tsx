import { Button, Flex, Form, Spin, Tooltip, Typography } from 'antd'
import { dialogStyles, formStyles } from '../lib/antd-theme'
import { ModalHost } from '../window/modal-host'

import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import * as React from 'react'

import { Repository } from '../../models/repository'
import { RetryAction, RetryActionType } from '../../models/retry-actions'
import { Dispatcher } from '../dispatcher'
import { DialogPathList } from '../lib/dialog-path-list'
import { assertNever } from '../../lib/fatal-error'
import { PopupType } from '../../models/popup'

interface ILocalChangesOverwrittenDialogProps {
  readonly repository: Repository
  readonly dispatcher: Dispatcher
  /**
   * Whether there's already a stash entry for the local branch.
   */
  readonly hasExistingStash: boolean
  /**
   * The action that should get executed if the user selects "Stash and Continue".
   */
  readonly retryAction: RetryAction
  /**
   * Callback to use when the dialog gets closed.
   */
  readonly onDismissed: () => void

  /**
   * The files that prevented the operation from completing, i.e. the files
   * that would be overwritten.
   */
  readonly files: ReadonlyArray<string>
}
interface ILocalChangesOverwrittenDialogState {
  readonly stashing: boolean
}

export class LocalChangesOverwrittenDialog extends React.Component<
  ILocalChangesOverwrittenDialogProps,
  ILocalChangesOverwrittenDialogState
> {
  public constructor(props: ILocalChangesOverwrittenDialogProps) {
    super(props)
    this.state = { stashing: false }
  }

  public render() {
    const overwrittenText =
      this.props.files.length > 0 ? '继续操作会覆盖以下文件。' : null

    return (
      <ModalHost
        id="local-changes-overwritten"
        onDismissed={this.onDismissPopup}
        onSubmit={this.onSubmit}
        role="alertdialog"
        ariaDescribedBy="local-changes-error-description"
        className="error"
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Flex className="dialog-header" style={dialogStyles.header}>
              <Typography.Title
                id={headingId}
                level={4}
                style={dialogStyles.heading}
              >
                本地更改将被覆盖
              </Typography.Title>
              {this.state.stashing && <Spin size="small" />}
              <Button
                type="text"
                size="small"
                className="close"
                onClick={dismiss}
              >
                <span className="sr-only">关闭</span>
                <Octicon symbol={closeIcon} />
              </Button>
            </Flex>
            <Form layout="vertical" onFinish={() => submit()} onReset={dismiss}>
              <fieldset
                disabled={this.state.stashing}
                style={formStyles.fieldset}
              >
                <Flex
                  className="dialog-content"
                  vertical
                  style={dialogStyles.body}
                >
                  <div
                    className="local-changes-overwrite-warning"
                    id="local-changes-error-description"
                  >
                    <p>
                      当前分支有未提交的更改，无法{this.getRetryActionName()}。
                      {overwrittenText}
                    </p>
                    <DialogPathList
                      className="overwritten-file-list"
                      items={this.props.files}
                    />
                    {this.renderStashText()}
                  </div>
                </Flex>
                {this.renderFooter()}
              </fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private get canStashChanges() {
    return (
      !this.props.hasExistingStash &&
      !this.state.stashing &&
      this.props.retryAction.type !== RetryActionType.PopStash
    )
  }

  private renderStashText() {
    if (!this.canStashChanges) {
      return null
    }

    return <p>可以先贮藏更改，等操作完成后再恢复。</p>
  }

  private renderFooter() {
    if (!this.canStashChanges) {
      return (
        <Flex className="dialog-footer" style={dialogStyles.footer}>
          <Button type="primary" htmlType="submit">
            关闭
          </Button>
        </Flex>
      )
    }

    return (
      <Flex className="dialog-footer" style={dialogStyles.footer}>
        <Button htmlType="reset">关闭</Button>
        <Tooltip
          title="将当前更改保存到贮藏中，稍后可以恢复。"
          mouseEnterDelay={0.4}
        >
          <Button type="primary" htmlType="submit">
            贮藏更改并继续
          </Button>
        </Tooltip>
      </Flex>
    )
  }

  private onSubmit = async () => {
    const { hasExistingStash, repository, dispatcher, retryAction } = this.props

    if (hasExistingStash) {
      // When there's an existing stash we don't let the user stash the changes
      // and we only show a "Close" button on the modal. In that case, the
      // "Close" button submits the dialog and should only dismiss it.
      this.props.onDismissed()
      return
    }

    this.setState({ stashing: true })

    // We know that there's no stash for the current branch so we can safely
    // tell createStashForCurrentBranch not to show a confirmation dialog which
    // would disrupt the async flow (since you can't await a dialog).
    const createdStash = await dispatcher.createStashForCurrentBranch(
      repository,
      false
    )

    this.props.onDismissed()

    if (createdStash) {
      await dispatcher.performRetry(retryAction)
    }
  }

  /**
   * on Dismiss, abort rebase if the retryAction is rebase, then call the onDismissed callback
   */
  private onDismissPopup = async () => {
    const { dispatcher, retryAction, onDismissed } = this.props
    // default dismiss handler , closes the popup via onPopupDismissedFn
    onDismissed()

    // Rebase flow is interrupted, user aborting due to unstashed changes, close outer multi commit operation popup
    if (retryAction.type === RetryActionType.Rebase) {
      dispatcher.closePopup(PopupType.MultiCommitOperation)
    }
  }

  /**
   * Returns a user-friendly string to describe the current retryAction.
   */
  private getRetryActionName() {
    switch (this.props.retryAction.type) {
      case RetryActionType.Checkout:
        return '检出'
      case RetryActionType.Pull:
        return '拉取'
      case RetryActionType.Merge:
        return '合并'
      case RetryActionType.Rebase:
        return '变基'
      case RetryActionType.Clone:
        return '克隆'
      case RetryActionType.Fetch:
        return '获取'
      case RetryActionType.Push:
        return '推送'
      case RetryActionType.CherryPick:
      case RetryActionType.CreateBranchForCherryPick:
        return '拣选提交'
      case RetryActionType.Squash:
        return '压缩提交'
      case RetryActionType.Reorder:
        return '调整提交顺序'
      case RetryActionType.DiscardChanges:
        return '丢弃更改'
      case RetryActionType.PopStash:
        return '恢复已贮藏的更改'
      default:
        assertNever(
          this.props.retryAction,
          `Unknown retryAction: ${this.props.retryAction}`
        )
    }
  }
}

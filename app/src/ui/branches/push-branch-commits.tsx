import { Button, Flex, Form, Spin, Typography } from 'antd'
import { dialogStyles, formStyles } from '../lib/antd-theme'
import { ModalHost } from '../window/modal-host'

import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import * as React from 'react'
import { Dispatcher } from '../dispatcher'
import { Branch } from '../../models/branch'

import { Repository } from '../../models/repository'

interface IPushBranchCommitsProps {
  readonly dispatcher: Dispatcher
  readonly repository: Repository
  readonly branch: Branch
  readonly onConfirm: (repository: Repository, branch: Branch) => void
  readonly onDismissed: () => void

  /**
   * Used to show the number of commits a branch is ahead by.
   * If this value is undefined, component defaults to publish view.
   */
  readonly unPushedCommits?: number
}

interface IPushBranchCommitsState {
  /**
   * A value indicating whether we're currently working on publishing
   * or pushing the branch to the remote. This value is used to tell
   * the dialog to apply the loading and disabled state which adds a
   * spinner and disables form controls for the duration of the operation.
   */
  readonly isPushingOrPublishing: boolean
}

/**
 * Simple type guard which allows us to substitute the non-obvious
 * this.props.unPushedCommits === undefined checks with
 * renderPublishView(this.props.unPushedCommits).
 */
function renderPublishView(
  unPushedCommits: number | undefined
): unPushedCommits is undefined {
  return unPushedCommits === undefined
}

/**
 * This component gets shown if the user attempts to open a PR with
 * a) An un-published branch
 * b) A branch that is ahead of its base branch
 *
 * In both cases, this asks the user if they'd like to push/publish the branch.
 * If they confirm we push/publish then open the PR page on dotcom.
 */
export class PushBranchCommits extends React.Component<
  IPushBranchCommitsProps,
  IPushBranchCommitsState
> {
  public constructor(props: IPushBranchCommitsProps) {
    super(props)

    this.state = { isPushingOrPublishing: false }
  }

  public render() {
    return (
      <ModalHost
        className="push-branch-commits-dialog"
        id="push-branch-commits"
        key="push-branch-commits"
        onDismissed={this.props.onDismissed}
        onSubmit={this.onSubmit}
        role="alertdialog"
        ariaDescribedBy="push-branch-commits-title push-branch-commits-message"
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Flex className="dialog-header" style={dialogStyles.header}>
              <Typography.Title
                id={headingId}
                level={4}
                style={dialogStyles.heading}
              >
                {this.renderDialogTitle()}
              </Typography.Title>
              {this.state.isPushingOrPublishing && <Spin size="small" />}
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
                disabled={this.state.isPushingOrPublishing}
                style={formStyles.fieldset}
              >
                {this.renderDialogContent()}

                <Flex className="dialog-footer" style={dialogStyles.footer}>
                  {this.renderButtonGroup()}
                </Flex>
              </fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private renderDialogContent() {
    if (renderPublishView(this.props.unPushedCommits)) {
      return (
        <Flex className="dialog-content" vertical style={dialogStyles.body}>
          <p id="push-branch-commits-title">创建拉取请求前需要先发布分支。</p>
          <p id="push-branch-commits-message">
            要立即发布 <em>{this.props.branch.name}</em> 并创建拉取请求吗？
          </p>
        </Flex>
      )
    }

    return (
      <Flex className="dialog-content" vertical style={dialogStyles.body}>
        <p id="push-branch-commits-title">
          还有 {this.props.unPushedCommits} 个本地提交尚未推送到远程仓库。
        </p>
        <p id="push-branch-commits-message">
          要在创建拉取请求之前将更改推送到 <em>{this.props.branch.name}</em>{' '}
          吗？
        </p>
      </Flex>
    )
  }

  private renderDialogTitle() {
    if (renderPublishView(this.props.unPushedCommits)) {
      return '发布分支？'
    }

    return '推送本地更改？'
  }

  private renderButtonGroup() {
    const publish = renderPublishView(this.props.unPushedCommits)
    return (
      <>
        {publish ? (
          <Button htmlType="reset">取消</Button>
        ) : (
          <Button onClick={this.onCreateWithoutPushButtonClick}>
            不推送，直接创建
          </Button>
        )}
        <Button type="primary" htmlType="submit">
          {publish ? '发布分支' : '推送提交'}
        </Button>
      </>
    )
  }

  private onCreateWithoutPushButtonClick = () => {
    this.props.onConfirm(this.props.repository, this.props.branch)
    this.props.onDismissed()
  }

  private onSubmit = async () => {
    const { repository, branch } = this.props

    this.setState({ isPushingOrPublishing: true })

    try {
      await this.props.dispatcher.push(repository)
    } finally {
      this.setState({ isPushingOrPublishing: false })
    }

    this.props.onConfirm(repository, branch)
    this.props.onDismissed()
  }
}

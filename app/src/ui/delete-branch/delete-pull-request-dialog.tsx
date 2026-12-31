import { Button, Flex, Form, Typography } from 'antd'
import { dialogStyles } from '../lib/antd-theme'
import { ModalHost } from '../window/modal-host'

import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { cancelOnSubmit, confirmAction } from '../dialog/form-actions'
import * as React from 'react'

import { Dispatcher } from '../dispatcher'

import { Repository } from '../../models/repository'
import { Branch } from '../../models/branch'
import { PullRequest } from '../../models/pull-request'

interface IDeleteBranchProps {
  readonly dispatcher: Dispatcher
  readonly repository: Repository
  readonly branch: Branch
  readonly pullRequest: PullRequest
  readonly onDismissed: () => void
}

export class DeletePullRequest extends React.Component<IDeleteBranchProps, {}> {
  public render() {
    return (
      <ModalHost
        id="delete-branch"
        onDismissed={this.props.onDismissed}
        onSubmit={this.deleteBranch}
        className="warning delete-pull-request-branch-dialog"
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Flex className="dialog-header" style={dialogStyles.header}>
              <Typography.Title
                id={headingId}
                level={4}
                style={dialogStyles.heading}
              >
                删除分支
              </Typography.Title>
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
              <Flex
                className="dialog-content"
                vertical
                style={dialogStyles.body}
              >
                <p>
                  确定要删除本地分支 <em>{this.props.branch.name}</em> 吗？
                </p>
                <p>此操作无法撤销。</p>
                <p>
                  此分支关联的拉取请求{' '}
                  <Button
                    type="text"
                    className="link-button-component"
                    onClick={this.openPullRequest}
                  >
                    #{this.props.pullRequest.pullRequestNumber}
                  </Button>{' '}
                  可能仍处于打开状态。若已合并，你也可以在 GitHub
                  上删除远程分支。
                </p>
              </Flex>
              <Flex
                className="dialog-footer button-group destructive"
                style={dialogStyles.footer}
              >
                <Button htmlType="submit" onClickCapture={cancelOnSubmit}>
                  取消
                </Button>
                <Button type="primary" onClick={confirmAction}>
                  删除
                </Button>
              </Flex>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private openPullRequest = () => {
    this.props.dispatcher.showPullRequest(this.props.repository)
  }

  private deleteBranch = () => {
    this.props.dispatcher.deleteLocalBranch(
      this.props.repository,
      this.props.branch
    )

    return this.props.onDismissed()
  }
}

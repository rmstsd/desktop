import { Button, Flex, Form, Spin, Typography } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'

import { ModalHost } from '../window/modal-host'

import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import * as React from 'react'

import { Dispatcher } from '../dispatcher'

import { RepositoryWithGitHubRepository } from '../../models/repository'

import { formatPath } from '../../lib/path'
import { SignInResult } from '../../lib/stores'

const okButtonText = '在浏览器中继续'

interface IWorkflowPushRejectedDialogProps {
  readonly rejectedPath: string
  readonly repository: RepositoryWithGitHubRepository
  readonly dispatcher: Dispatcher
  readonly onDismissed: () => void
}
interface IWorkflowPushRejectedDialogState {
  readonly loading: boolean
}
/**
 * The dialog shown when a push is rejected due to it modifying a
 * workflow file without the workflow oauth scope.
 */
export class WorkflowPushRejectedDialog extends React.Component<
  IWorkflowPushRejectedDialogProps,
  IWorkflowPushRejectedDialogState
> {
  public constructor(props: IWorkflowPushRejectedDialogProps) {
    super(props)
    this.state = { loading: false }
  }

  public render() {
    return (
      <ModalHost
        id="workflow-push-rejected"
        onDismissed={this.props.onDismissed}
        onSubmit={this.onSignIn}
        className="error"
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Flex
              className="dialog-header"
              align="center"
              gap={token.marginXS}
              style={{
                padding: `${token.paddingSM}px ${token.paddingLG}px`,
                height: 'auto',
              }}
            >
              <Typography.Title
                id={headingId}
                level={5}
                style={{ margin: 0, flex: 1, minWidth: 0 }}
              >
                推送被拒绝
              </Typography.Title>
              {this.state.loading && <Spin className="icon" size="small" />}
              <Button
                type="text"
                size="small"
                className="close"
                onClick={dismiss}
                title="关闭"
              >
                <span className="sr-only">关闭</span>
                <Octicon symbol={closeIcon} />
              </Button>
            </Flex>
            <Form onFinish={() => submit()} onReset={dismiss} layout="vertical">
              <Flex
                className="workflow-push-error-body"
                vertical={true}
                style={{ flex: '1 1 auto', minWidth: 0, minHeight: 0 }}
              >
                <Flex
                  className="dialog-content"
                  vertical={true}
                  gap={token.marginSM}
                  style={{
                    padding: token.paddingLG,
                    paddingTop: token.paddingXS,
                    minWidth: 0,
                    overflow: 'auto',
                  }}
                >
                  <p>
                    此次推送修改了工作流文件{' '}
                    <Typography.Text code={true}>
                      {formatPath(this.props.rejectedPath)}
                    </Typography.Text>
                    ，因此被服务器拒绝。GitHub Desktop
                    需要获得额外权限，才能推送对工作流文件的更改。
                  </p>
                  <p>是否在浏览器中授权 GitHub Desktop 更新工作流文件？</p>
                </Flex>
                <Flex
                  className="dialog-footer"
                  justify="end"
                  gap={token.marginXS}
                  wrap={true}
                  style={{
                    padding: `${token.paddingSM}px ${token.paddingLG}px`,
                    background: token.colorBgLayout,
                    borderTop: `${token.lineWidth}px solid ${token.colorBorderSecondary}`,
                  }}
                >
                  <Flex
                    className="workflow-push-error-actions"
                    gap={token.marginXS}
                    justify="end"
                    wrap={true}
                  >
                    <Button type="default" htmlType="reset">
                      取消
                    </Button>
                    <Button type="primary" htmlType="submit">
                      {okButtonText}
                    </Button>
                  </Flex>
                </Flex>
              </Flex>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private onSignIn = async () => {
    this.setState({ loading: true })

    const { repository, dispatcher } = this.props
    const { endpoint } = repository.gitHubRepository

    const result = await new Promise<SignInResult>(async resolve => {
      dispatcher.beginBrowserBasedSignIn(endpoint, resolve)
    })

    if (result.kind === 'success') {
      dispatcher.push(repository)
    }

    this.props.onDismissed()
  }
}

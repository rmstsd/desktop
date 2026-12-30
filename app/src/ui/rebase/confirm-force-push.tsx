import { Button, Checkbox, Flex, Form, Tag, Typography } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import { DialogPreferredFocusClassName, ModalHost } from '../window/modal-host'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import * as React from 'react'

import { Repository } from '../../models/repository'

import { Dispatcher } from '../dispatcher'

interface IConfirmForcePushProps {
  readonly dispatcher: Dispatcher
  readonly repository: Repository
  readonly upstreamBranch: string
  readonly askForConfirmationOnForcePush: boolean
  readonly onDismissed: () => void
}

interface IConfirmForcePushState {
  readonly isLoading: boolean
  readonly askForConfirmationOnForcePush: boolean
}

export class ConfirmForcePush extends React.Component<
  IConfirmForcePushProps,
  IConfirmForcePushState
> {
  public constructor(props: IConfirmForcePushProps) {
    super(props)

    this.state = {
      isLoading: false,
      askForConfirmationOnForcePush: props.askForConfirmationOnForcePush,
    }
  }

  public render() {
    return (
      <ModalHost
        onDismissed={this.props.onDismissed}
        onSubmit={this.onForcePush}
        dismissDisabled={this.state.isLoading}
        className="warning"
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
                确定要强制推送吗？
              </Typography.Title>
              {!this.state.isLoading && (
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
            <Form layout="vertical">
              <Flex
                vertical
                gap={token.marginSM}
                style={{
                  padding: token.paddingLG,
                  paddingTop: token.paddingXS,
                  overflow: 'auto',
                }}
              >
                <p>
                  强制推送会改写远程分支 <Tag>{this.props.upstreamBranch}</Tag>{' '}
                  的提交历史。在此分支上协作的其他人需要重置本地分支，使其与远程分支的提交历史一致。
                </p>
                <div
                  className="force-push-confirmation-preference"
                  onDoubleClick={event => event.stopPropagation()}
                >
                  <Checkbox
                    checked={!this.state.askForConfirmationOnForcePush}
                    onChange={event =>
                      this.onAskForConfirmationOnForcePushChanged(
                        event.target.checked
                      )
                    }
                  >
                    不再显示此提示
                  </Checkbox>
                </div>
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
                  className={DialogPreferredFocusClassName}
                  onClick={dismiss}
                >
                  取消
                </Button>
                <Button
                  type="primary"
                  htmlType="button"
                  onClick={() => submit()}
                >
                  强制推送
                </Button>
              </Flex>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private onAskForConfirmationOnForcePushChanged = (checked: boolean) => {
    const value = !checked

    this.setState({ askForConfirmationOnForcePush: value })
  }

  private onForcePush = async () => {
    this.props.dispatcher.setConfirmForcePushSetting(
      this.state.askForConfirmationOnForcePush
    )
    this.props.onDismissed()

    await this.props.dispatcher.performForcePush(this.props.repository)
  }
}

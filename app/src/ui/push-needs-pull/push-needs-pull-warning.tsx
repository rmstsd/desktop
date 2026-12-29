import { Flex, Typography, Button, Form, Spin } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'

import { ModalHost } from '../window/modal-host'

import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import * as React from 'react'
import { Dispatcher } from '../dispatcher'

import { FetchType } from '../../models/fetch'
import { Repository } from '../../models/repository'

interface IPushNeedsPullWarningProps {
  readonly dispatcher: Dispatcher
  readonly repository: Repository
  readonly onDismissed: () => void
}

interface IPushNeedsPullWarningState {
  readonly isLoading: boolean
}

export class PushNeedsPullWarning extends React.Component<
  IPushNeedsPullWarningProps,
  IPushNeedsPullWarningState
> {
  public constructor(props: IPushNeedsPullWarningProps) {
    super(props)

    this.state = {
      isLoading: false,
    }
  }

  public render() {
    return (
      <ModalHost
        onDismissed={this.props.onDismissed}
        onSubmit={this.onFetch}
        dismissDisabled={this.state.isLoading}
        className="warning"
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
                远程分支有新提交
              </Typography.Title>
              {this.state.isLoading && <Spin className="icon" size="small" />}
              {!this.state.isLoading && (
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
              )}
            </Flex>
            <Form onFinish={() => submit()} onReset={dismiss} layout="vertical">
              <fieldset
                disabled={this.state.isLoading}
                style={{
                  border: 0,
                  margin: 0,
                  padding: 0,
                  minWidth: 0,
                  minHeight: 0,
                  display: 'flex',
                  flexDirection: 'column',
                }}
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
                    远程分支包含本地分支尚未同步的提交，暂时无法推送。请先获取这些提交并将其整合到本地分支，然后再推送。
                  </p>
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
                    className="push-needs-pull-actions"
                    gap={token.marginXS}
                    justify="end"
                    wrap={true}
                  >
                    <Button type="default" htmlType="reset">
                      取消
                    </Button>
                    <Button
                      type="primary"
                      htmlType="submit"
                      disabled={this.state.isLoading}
                    >
                      获取
                    </Button>
                  </Flex>
                </Flex>
              </fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private onFetch = async () => {
    this.setState({ isLoading: true })
    await this.props.dispatcher.fetch(
      this.props.repository,
      FetchType.UserInitiatedTask
    )
    this.setState({ isLoading: false })
    this.props.onDismissed()
  }
}

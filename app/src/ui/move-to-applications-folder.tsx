import { Button, Checkbox, Flex, Form, Tooltip, Typography } from 'antd'
import { dialogStyles } from './lib/antd-theme'
import { ModalHost } from './window/modal-host'

import { Octicon } from './octicons'
import { x as closeIcon } from './octicons/octicons.generated'

import * as React from 'react'

import { Dispatcher } from './dispatcher'

interface IMoveToApplicationsFolderProps {
  readonly dispatcher: Dispatcher

  /**
   * Callback to use when the dialog gets closed.
   */
  readonly onDismissed: () => void
}

interface IMoveToApplicationsFolderState {
  readonly askToMoveToApplicationsFolder: boolean
}

export class MoveToApplicationsFolder extends React.Component<
  IMoveToApplicationsFolderProps,
  IMoveToApplicationsFolderState
> {
  public constructor(props: IMoveToApplicationsFolderProps) {
    super(props)
    this.state = {
      askToMoveToApplicationsFolder: true,
    }
  }

  public render() {
    return (
      <ModalHost
        id="move-to-applications-folder"
        onDismissed={this.props.onDismissed}
        onSubmit={this.onSubmit}
        backdropDismissable={false}
        className="warning"
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Flex className="dialog-header" style={dialogStyles.header}>
              <Typography.Title
                id={headingId}
                level={4}
                style={dialogStyles.heading}
              >
                要将 GitHub Desktop 移至“应用程序”文件夹吗？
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
                  GitHub Desktop
                  当前从“应用程序”文件夹以外的位置运行，可能会导致登录失败等问题。
                </p>
                <p>移至“应用程序”文件夹后，GitHub Desktop 将自动重新启动。</p>
                <div className="move-to-applications-preference">
                  <Checkbox
                    className="checkbox-component"
                    checked={!this.state.askToMoveToApplicationsFolder}
                    onChange={event =>
                      this.onAskToMoveToApplicationsFolderChanged(
                        event.target.checked
                      )
                    }
                  >
                    不再显示此提示
                  </Checkbox>
                </div>
              </Flex>
              {this.renderFooter()}
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private renderFooter() {
    return (
      <Flex className="dialog-footer" style={dialogStyles.footer}>
        <Button onClick={this.onNotNow}>暂不移动</Button>
        <Tooltip
          title="将 GitHub Desktop 移至“应用程序”文件夹并重新启动应用。"
          mouseEnterDelay={0.4}
        >
          <Button type="primary" htmlType="submit">
            移动并重启
          </Button>
        </Tooltip>
      </Flex>
    )
  }

  private onAskToMoveToApplicationsFolderChanged = (checked: boolean) => {
    const value = !checked

    this.setState({ askToMoveToApplicationsFolder: value })
  }

  private onNotNow = () => {
    this.props.onDismissed()
    this.props.dispatcher.setAskToMoveToApplicationsFolderSetting(
      this.state.askToMoveToApplicationsFolder
    )
  }

  private onSubmit = async () => {
    this.props.onDismissed()

    try {
      await this.props.dispatcher.moveToApplicationsFolder()
    } catch (error) {
      this.props.dispatcher.postError(error)
    }
  }
}

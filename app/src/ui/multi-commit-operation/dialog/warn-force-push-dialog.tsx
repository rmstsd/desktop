import { Button, Checkbox, Flex, Form, Typography } from 'antd'
import { ModalHost } from '../../window/modal-host'
import { desktopToken as token } from '../../lib/antd-theme'
import { Octicon } from '../../octicons'
import { x as closeIcon } from '../../octicons/octicons.generated'

import * as React from 'react'

import { Dispatcher } from '../../dispatcher'

const operationNames: Record<string, string> = {
  Amend: '修改最后一次提交',
  Rebase: '变基',
  Squash: '压缩提交',
  Reorder: '调整提交顺序',
  'Cherry-pick': '拣选提交',
  Merge: '合并',
}

interface IWarnForcePushProps {
  /** The operation identifier, translated for display in the dialog. */
  readonly operation: string
  readonly dispatcher: Dispatcher
  readonly askForConfirmationOnForcePush: boolean
  readonly onBegin: () => void
  readonly onDismissed: () => void
}

interface IWarnForcePushState {
  readonly askForConfirmationOnForcePush: boolean
}

export class WarnForcePushDialog extends React.Component<
  IWarnForcePushProps,
  IWarnForcePushState
> {
  public constructor(props: IWarnForcePushProps) {
    super(props)

    this.state = {
      askForConfirmationOnForcePush: props.askForConfirmationOnForcePush,
    }
  }

  public render() {
    const { operation, onDismissed } = this.props

    const operationName = operationNames[operation] ?? operation

    return (
      <ModalHost
        onDismissed={onDismissed}
        onSubmit={this.onBegin}
        backdropDismissable={false}
        role="alertdialog"
        ariaDescribedBy="warn-force-push-confirmation-title warn-force-push-confirmation-message"
        className="warning"
      >
        {({ headingId, dismiss }) => (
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
                {operationName}后需要强制推送
              </Typography.Title>
              <Button
                type="text"
                size="small"
                className="close"
                title="关闭"
                icon={<Octicon symbol={closeIcon} />}
                onClick={dismiss}
              />
            </Flex>
            <Form layout="vertical" onFinish={this.onBegin} onReset={dismiss}>
              <Flex
                className="force-push-warning-content"
                vertical={true}
                gap={token.marginSM}
                style={{
                  padding: token.paddingLG,
                  paddingTop: token.paddingXS,
                }}
              >
                <Typography.Paragraph
                  id="warn-force-push-confirmation-title"
                  style={{ margin: 0 }}
                >
                  确定要{operationName}吗？
                </Typography.Paragraph>
                <Typography.Paragraph
                  id="warn-force-push-confirmation-message"
                  style={{ margin: 0 }}
                >
                  {operationName}完成后，GitHub Desktop
                  将允许你强制推送此分支，以更新上游分支。强制推送会改写远程提交历史，可能影响在此分支上协作的其他人。
                </Typography.Paragraph>
                <Flex
                  className="force-push-warning-preference"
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
                </Flex>
              </Flex>
              <Flex
                className="force-push-warning-actions"
                justify="end"
                gap={token.marginXS}
                wrap={true}
                style={{
                  padding: `${token.paddingSM}px ${token.paddingLG}px`,
                  background: token.colorBgLayout,
                  borderTop: `1px solid ${token.colorBorderSecondary}`,
                }}
              >
                <Button htmlType="reset">取消</Button>
                <Button type="primary" htmlType="submit">
                  开始{operationName}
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

  private onBegin = async () => {
    this.props.dispatcher.setConfirmForcePushSetting(
      this.state.askForConfirmationOnForcePush
    )

    this.props.onBegin()
  }
}

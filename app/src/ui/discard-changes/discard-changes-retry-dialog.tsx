import { Checkbox, Tooltip, Flex, Typography, Button, Form, Spin } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'

import { ModalHost } from '../window/modal-host'

import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { cancelOnSubmit, confirmAction } from '../dialog/form-actions'
import * as React from 'react'

import { Dispatcher } from '../dispatcher'
import { TrashNameLabel } from '../lib/context-menu'
import { RetryAction } from '../../models/retry-actions'

interface IDiscardChangesRetryDialogProps {
  readonly dispatcher: Dispatcher
  readonly retryAction: RetryAction
  readonly onDismissed: () => void
  readonly onConfirmDiscardChangesChanged: (optOut: boolean) => void
}

interface IDiscardChangesRetryDialogState {
  readonly retrying: boolean
  readonly confirmDiscardChanges: boolean
}

export class DiscardChangesRetryDialog extends React.Component<
  IDiscardChangesRetryDialogProps,
  IDiscardChangesRetryDialogState
> {
  public constructor(props: IDiscardChangesRetryDialogProps) {
    super(props)
    this.state = { retrying: false, confirmDiscardChanges: true }
  }

  public render() {
    const { retrying } = this.state

    return (
      <ModalHost
        id="discard-changes-retry"
        onDismissed={this.props.onDismissed}
        onSubmit={this.onSubmit}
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
                丢弃后将无法恢复这些更改
              </Typography.Title>
              {retrying && <Spin className="icon" size="small" />}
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
              <fieldset
                disabled={retrying}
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
                  <p>无法将更改过的文件移至{TrashNameLabel}。</p>
                  <div className="discard-failure-reasons">
                    可能的原因如下
                    <ul>
                      <li>{TrashNameLabel}已设置为立即删除文件。</li>
                      <li>没有移动文件的权限。</li>
                    </ul>
                  </div>
                  <p>如果继续，你将无法从{TrashNameLabel}中恢复这些更改。</p>
                  {this.renderConfirmDiscardChanges()}
                </Flex>
                {this.renderFooter()}
              </fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private renderConfirmDiscardChanges() {
    return (
      <Flex
        className="discard-confirmation-preference"
        onDoubleClick={event => event.stopPropagation()}
      >
        <Checkbox
          checked={!this.state.confirmDiscardChanges}
          onChange={event =>
            this.onConfirmDiscardChangesChanged(event.target.checked)
          }
        >
          不再显示此提示
        </Checkbox>
      </Flex>
    )
  }

  private renderFooter() {
    return (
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
          className="discard-retry-actions"
          gap={token.marginXS}
          justify="end"
          wrap={true}
        >
          <Button
            type="default"
            htmlType="submit"
            onClickCapture={cancelOnSubmit}
          >
            取消
          </Button>
          <Tooltip
            mouseEnterDelay={0.4}
            title="此操作将永久丢弃更改，无法恢复。"
          >
            <Button type="primary" htmlType="button" onClick={confirmAction}>
              永久丢弃更改
            </Button>
          </Tooltip>
        </Flex>
      </Flex>
    )
  }

  private onConfirmDiscardChangesChanged = (checked: boolean) => {
    const value = !checked

    this.setState({ confirmDiscardChanges: value })
  }

  private onSubmit = async () => {
    const { dispatcher, retryAction } = this.props

    this.setState({ retrying: true })

    await dispatcher.performRetry(retryAction)

    this.props.onConfirmDiscardChangesChanged(this.state.confirmDiscardChanges)
    this.props.onDismissed()
  }
}

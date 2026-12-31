import { Button, Flex, Form, Radio, Typography } from 'antd'
import { dialogStyles, formStyles } from '../lib/antd-theme'
import { ModalHost } from '../window/modal-host'

import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { cancelOnSubmit, confirmAction } from '../dialog/form-actions'
import * as React from 'react'

import { ISecretScanResult } from './push-protection-error-dialog'

export enum BypassReason {
  FalsePositive = 'false_positive',
  UsedInTests = 'used_in_tests',
  WillFixLater = 'will_fix_later',
}

export type BypassReasonType =
  | BypassReason.FalsePositive
  | BypassReason.UsedInTests
  | BypassReason.WillFixLater

interface IBypassPushProtectionDialogProps {
  /** The secret to be bypassed */
  readonly secret: ISecretScanResult

  /** The function to call when the user clicks the bypass button */
  readonly bypassPushProtection: (
    secret: ISecretScanResult,
    reason: BypassReasonType
  ) => void

  readonly onDismissed: () => void
}

interface IBypassPushProtectionDialogState {
  readonly reason: BypassReasonType
}
/**
 * The dialog shown when a user wants to bypass the push protection feature of secret scanning.
 */
export class BypassPushProtectionDialog extends React.Component<
  IBypassPushProtectionDialogProps,
  IBypassPushProtectionDialogState
> {
  public constructor(props: IBypassPushProtectionDialogProps) {
    super(props)
    this.state = {
      reason: BypassReason.FalsePositive,
    }
  }

  public render() {
    const items = [
      {
        title: '仅用于测试',
        description:
          '此机密信息没有安全风险。即使他人发现了它，也无法造成损害或访问敏感信息。',
        key: BypassReason.UsedInTests,
      },
      {
        title: '扫描误报',
        description: '检测到的字符串不属于机密信息。',
        key: BypassReason.FalsePositive,
      },
      {
        title: '我会稍后处理',
        description:
          '这是真实的机密信息。我了解泄露风险，并需要将其吊销。此操作将触发安全警报，并通知仓库管理员。',
        key: BypassReason.WillFixLater,
      },
    ]

    return (
      <ModalHost
        onDismissed={this.props.onDismissed}
        onSubmit={this.bypassPushProtection}
        className="bypass-push-protection-dialog"
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Flex className="dialog-header" style={dialogStyles.header}>
              <Typography.Title
                id={headingId}
                level={4}
                style={dialogStyles.heading}
              >
                绕过推送保护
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
                <fieldset
                  className="vertical-segmented-control"
                  style={formStyles.fieldset}
                >
                  <legend
                    id="vertical-segment-control-label"
                    style={formStyles.legend}
                  >{`为什么要绕过对 ${this.props.secret.description} 的推送保护？`}</legend>
                  <Radio.Group
                    className="vertical-segmented-control"
                    value={this.state.reason}
                    onChange={event =>
                      this.onSelectionChanged(event.target.value)
                    }
                  >
                    {items.map(item => (
                      <Radio
                        className="radio-button-component"
                        key={item.key}
                        value={item.key}
                        tabIndex={item.key === this.state.reason ? 0 : -1}
                      >
                        <div className="title">{item.title}</div>
                        {'description' in item && item.description && (
                          <p>{item.description}</p>
                        )}
                      </Radio>
                    ))}
                  </Radio.Group>
                </fieldset>
              </Flex>
              <Flex
                className="dialog-footer button-group destructive"
                style={dialogStyles.footer}
              >
                <Button htmlType="submit" onClickCapture={cancelOnSubmit}>
                  取消
                </Button>
                <Button type="primary" onClick={confirmAction}>
                  允许公开此机密信息
                </Button>
              </Flex>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private onSelectionChanged = (reason: BypassReasonType) => {
    this.setState({ reason })
  }

  private bypassPushProtection = () => {
    this.props.bypassPushProtection(this.props.secret, this.state.reason)
  }
}

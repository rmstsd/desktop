import { Button } from 'antd'
import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { Radio } from '../lib/antd-ui/radio'
import { Label } from '../lib/antd-ui/label'
import { RadioGroup } from '../lib/antd-ui/radio-group'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { Modal } from '../lib/antd-ui/modal'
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
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                绕过推送保护
              </Modal.Heading>
              <Button
                type="text"
                size="small"
                className="close"
                onClick={dismiss}
              >
                <span className="sr-only">关闭</span>
                <Octicon symbol={closeIcon} />
              </Button>
            </Modal.Header>
            <Form onSubmit={submit} onReset={dismiss}>
              <Fieldset>
                <Modal.Body className="dialog-content">
                  <Fieldset className="vertical-segmented-control">
                    <Fieldset.Legend id="vertical-segment-control-label">{`为什么要绕过对 ${this.props.secret.description} 的推送保护？`}</Fieldset.Legend>
                    <RadioGroup
                      className="vertical-segmented-control"
                      value={String(this.state.reason)}
                      onChange={value => {
                        const selected = items.find(
                          option => String(option.key) === value
                        )
                        if (selected !== undefined) {
                          this.onSelectionChanged(selected.key)
                        }
                      }}
                    >
                      {items.map(item => (
                        <Radio
                          className="radio-button-component"
                          key={item.key}
                          value={String(item.key)}
                          inputRef={input => {
                            if (input)
                              input.tabIndex =
                                item.key === this.state.reason ? 0 : -1
                          }}
                        >
                          <Radio.Content
                            onDoubleClick={event =>
                              event.currentTarget
                                .closest('form')
                                ?.requestSubmit()
                            }
                          >
                            <Radio.Control>
                              <Radio.Indicator />
                            </Radio.Control>
                            <Label>
                              <div className="title">{item.title}</div>
                              {'description' in item && item.description && (
                                <p>{item.description}</p>
                              )}
                            </Label>
                          </Radio.Content>
                        </Radio>
                      ))}
                    </RadioGroup>
                  </Fieldset>
                </Modal.Body>
                <Modal.Footer className="dialog-footer button-group destructive">
                  <Button htmlType="submit" onClickCapture={cancelOnSubmit}>
                    取消
                  </Button>
                  <Button type="primary" onClick={confirmAction}>
                    允许公开此机密信息
                  </Button>
                </Modal.Footer>
              </Fieldset>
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

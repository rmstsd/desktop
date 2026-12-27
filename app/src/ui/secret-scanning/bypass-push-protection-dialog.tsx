import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { Radio } from '../lib/antd-ui/radio'
import { Label } from '../lib/antd-ui/label'
import { RadioGroup } from '../lib/antd-ui/radio-group'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { Modal } from '../lib/antd-ui/modal'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button } from '../lib/antd-ui/button'
import {
  cancelOnSubmit,
  interceptFormClick,
  confirmAction,
} from '../dialog/form-actions'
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
        title: "It's used in tests",
        description:
          'The secret poses no risk. If anyone finds it, they cannot do any damage or gain access to sensitive information.',
        key: BypassReason.UsedInTests,
      },
      {
        title: "It's a false positive",
        description: 'The detected string is not a secret',
        key: BypassReason.FalsePositive,
      },
      {
        title: "I'll fix it later",
        description:
          'The secret is real, I understand the risk, and I will need to revoke it. This will open a security alert and notify admins of this repository.',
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
                {__DARWIN__ ? 'Bypass Push Detection' : 'Bypass push detection'}
              </Modal.Heading>
              <Button
                variant="ghost"
                size="sm"
                className="close"
                onPress={dismiss}
              >
                <span className="sr-only">关闭</span>
                <Octicon symbol={closeIcon} />
              </Button>
            </Modal.Header>
            <Form onSubmit={submit} onReset={dismiss}>
              <Fieldset>
                <Modal.Body className="dialog-content">
                  <Fieldset className="vertical-segmented-control">
                    <Fieldset.Legend id="vertical-segment-control-label">{`Why are you bypassing this ${this.props.secret.description}?`}</Fieldset.Legend>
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
                <Modal.Footer className="dialog-footer">
                  <ButtonGroup className="button-group destructive">
                    <Button
                      variant="secondary"
                      className="button-component"
                      type="submit"
                      render={interceptFormClick(cancelOnSubmit)}
                    >
                      取消
                    </Button>
                    <Button
                      variant="primary"
                      className="button-component"
                      type="button"
                      onClick={confirmAction}
                    >
                      Allow me to expose this secret
                    </Button>
                  </ButtonGroup>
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

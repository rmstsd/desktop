import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'
import { Spinner } from '../lib/antd-ui/spinner'

import { Checkbox } from '../lib/antd-ui/checkbox'
import { Label } from '../lib/antd-ui/label'
import { Modal } from '../lib/antd-ui/modal'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button } from '../lib/antd-ui/button'
import {
  cancelOnSubmit,
  interceptFormClick,
  confirmAction,
} from '../dialog/form-actions'
import { Tooltip } from '../lib/antd-ui/tooltip'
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
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                丢弃后将无法恢复这些更改
              </Modal.Heading>
              {retrying && <Spinner className="icon" size="sm" />}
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
              <Fieldset
                render={props => <fieldset {...props} disabled={retrying} />}
              >
                <Modal.Body className="dialog-content">
                  <p>无法将更改过的文件移至{TrashNameLabel}。</p>
                  <div>
                    可能的原因如下
                    <ul>
                      <li>{TrashNameLabel}已设置为立即删除文件。</li>
                      <li>没有移动文件的权限。</li>
                    </ul>
                  </div>
                  <p>如果继续，你将无法从{TrashNameLabel}中恢复这些更改。</p>
                  {this.renderConfirmDiscardChanges()}
                </Modal.Body>
                {this.renderFooter()}
              </Fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private renderConfirmDiscardChanges() {
    return (
      <Checkbox
        className="checkbox-component"
        isSelected={!this.state.confirmDiscardChanges}
        onChange={this.onConfirmDiscardChangesChanged}
        onDoubleClick={event => event.stopPropagation()}
      >
        <Checkbox.Content>
          <Checkbox.Control>
            <Checkbox.Indicator />
          </Checkbox.Control>
          <Label>不再显示此提示</Label>
        </Checkbox.Content>
      </Checkbox>
    )
  }

  private renderFooter() {
    return (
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
          <Tooltip delay={400}>
            <Button
              variant="primary"
              className="button-component"
              type="button"
              onClick={confirmAction}
            >
              永久丢弃更改
            </Button>
            <Tooltip.Content>此操作将永久丢弃更改，无法恢复。</Tooltip.Content>
          </Tooltip>
        </ButtonGroup>
      </Modal.Footer>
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

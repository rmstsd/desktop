import { ModalHost } from '../../window/modal-host'
import { Form } from '../../lib/antd-ui/form'
import { Fieldset } from '../../lib/antd-ui/fieldset'
import { Octicon } from '../../octicons'
import { x as closeIcon } from '../../octicons/octicons.generated'

import { Checkbox } from '../../lib/antd-ui/checkbox'
import { Label } from '../../lib/antd-ui/label'
import { Modal } from '../../lib/antd-ui/modal'
import { ButtonGroup } from '../../lib/antd-ui/button-group'
import { Button } from '../../lib/antd-ui/button'
import { interceptFormClick } from '../../dialog/form-actions'
import * as React from 'react'

import { Dispatcher } from '../../dispatcher'

interface IWarnForcePushProps {
  /**
   * This is expected to be capitalized for correct output on windows and macOs.
   *
   * Examples:
   *  - Rebase
   *  - Squash
   *  - Reorder
   *  - Amend
   */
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

    const title = __DARWIN__
      ? `${operation} Will Require Force Push`
      : `${operation} will require force push`

    return (
      <ModalHost
        onDismissed={onDismissed}
        onSubmit={this.onBegin}
        backdropDismissable={false}
        role="alertdialog"
        ariaDescribedBy="warn-force-push-confirmation-title warn-force-push-confirmation-message"
        className="warning"
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                {title}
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
                  <p id="warn-force-push-confirmation-title">
                    Are you sure you want to {operation.toLowerCase()}?
                  </p>
                  <p id="warn-force-push-confirmation-message">
                    At the end of the {operation.toLowerCase()} flow, GitHub
                    Desktop will enable you to force push the branch to update
                    the upstream branch. Force pushing will alter the history on
                    the remote and potentially cause problems for others
                    collaborating on this branch.
                  </p>
                  <div>
                    <Checkbox
                      className="checkbox-component"
                      isSelected={!this.state.askForConfirmationOnForcePush}
                      onChange={this.onAskForConfirmationOnForcePushChanged}
                      onDoubleClick={event => event.stopPropagation()}
                    >
                      <Checkbox.Content>
                        <Checkbox.Control>
                          <Checkbox.Indicator />
                        </Checkbox.Control>
                        <Label>Do not show this message again</Label>
                      </Checkbox.Content>
                    </Checkbox>
                  </div>
                </Modal.Body>
                <Modal.Footer className="dialog-footer">
                  <ButtonGroup className="button-group">
                    <Button
                      variant="secondary"
                      className="button-component"
                      type="reset"
                      render={interceptFormClick(this.props.onDismissed)}
                    >
                      取消
                    </Button>
                    <Button
                      variant="primary"
                      className="button-component"
                      type="submit"
                    >{`Begin ${
                      __DARWIN__ ? operation : operation.toLowerCase()
                    }`}</Button>
                  </ButtonGroup>
                </Modal.Footer>
              </Fieldset>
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

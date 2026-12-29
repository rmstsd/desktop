import { ModalHost } from '../../window/modal-host'
import { Form } from '../../lib/antd-ui/form'
import { Fieldset } from '../../lib/antd-ui/fieldset'
import { Octicon } from '../../octicons'
import { x as closeIcon } from '../../octicons/octicons.generated'

import { Modal } from '../../lib/antd-ui/modal'
import { ButtonGroup } from '../../lib/antd-ui/button-group'
import { Button } from '../../lib/antd-ui/button'
import {
  cancelOnSubmit,
  interceptFormClick,
  confirmAction,
} from '../../dialog/form-actions'
import * as React from 'react'

interface IConfirmAbortDialogProps {
  /**
   * This is expected to be capitalized for correct output on windows and macOs.
   *
   * Examples:
   *  - Rebase
   *  - Cherry-pick
   *  - Squash
   */
  readonly operation: string
  readonly onReturnToConflicts: () => void
  readonly onConfirmAbort: () => Promise<void>
}

interface IConfirmAbortDialogState {
  readonly isAborting: boolean
}

export class ConfirmAbortDialog extends React.Component<
  IConfirmAbortDialogProps,
  IConfirmAbortDialogState
> {
  public constructor(props: IConfirmAbortDialogProps) {
    super(props)
    this.state = {
      isAborting: false,
    }
  }

  private onSubmit = async () => {
    this.setState({
      isAborting: true,
    })

    await this.props.onConfirmAbort()

    this.setState({
      isAborting: false,
    })
  }

  private onCancel = async () => {
    return this.props.onReturnToConflicts()
  }

  public render() {
    const { operation } = this.props
    return (
      <ModalHost
        id="abort-warning"
        onDismissed={this.onCancel}
        onSubmit={this.onSubmit}
        role="alertdialog"
        ariaDescribedBy="abort-operation-confirmation"
        className="warning"
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                {__DARWIN__
                  ? `Confirm Abort ${operation}`
                  : `Confirm abort ${operation.toLowerCase()}`}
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
              <Fieldset
                render={props => (
                  <fieldset {...props} disabled={this.state.isAborting} />
                )}
              >
                <Modal.Body className="dialog-content">
                  <div
                    className="column-left abort-operation-confirmation"
                    id="abort-operation-confirmation"
                  >
                    <p>
                      Are you sure you want to abort this{' '}
                      {operation.toLowerCase()}?
                    </p>
                    <p>
                      This will take you back to the original branch state and
                      the conflicts you have already resolved will be discarded.
                    </p>
                  </div>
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
                      {__DARWIN__
                        ? `Abort ${operation}`
                        : `Abort ${operation.toLowerCase()}`}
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
}

import { ModalHost } from '../../window/modal-host'
import { Form } from '../../lib/antd-ui/form'
import { Fieldset } from '../../lib/antd-ui/fieldset'
import { Octicon } from '../../octicons'
import { x as closeIcon } from '../../octicons/octicons.generated'

import { Modal } from '../../lib/antd-ui/modal'
import { ButtonGroup } from '../../lib/antd-ui/button-group'
import { Button } from '../../lib/antd-ui/button'
import { interceptFormClick } from '../../dialog/form-actions'
import * as React from 'react'

interface ICopilotConflictResolutionAlwaysNudgeProps {
  readonly onAlwaysUseCopilot: () => void
  readonly onDecline: () => void
  readonly onDismissed: () => void
}

/**
 * Dialog nudging the user to enable the "Always use Copilot when conflicts are
 * detected" setting after they've used Copilot conflict resolution multiple
 * times in a row.
 */
export class CopilotConflictResolutionAlwaysNudge extends React.Component<ICopilotConflictResolutionAlwaysNudgeProps> {
  private onYes = () => {
    this.props.onAlwaysUseCopilot()
  }

  private onNo = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault()
    this.props.onDecline()
  }

  public render() {
    return (
      <ModalHost
        id="copilot-conflict-resolution-always-nudge"
        onDismissed={this.props.onDismissed}
        onSubmit={this.onYes}
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                {__DARWIN__
                  ? 'Always Use Copilot for Conflict Resolution?'
                  : 'Always use Copilot for conflict resolution?'}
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
                  <p>
                    Would you like to automatically start with Copilot whenever
                    conflicts are detected? You can change this anytime in{' '}
                    {__DARWIN__
                      ? 'Settings → Copilot'
                      : 'File → Options → Copilot'}
                    .
                  </p>
                </Modal.Body>
                <Modal.Footer className="dialog-footer">
                  <ButtonGroup className="button-group">
                    <Button
                      variant="secondary"
                      className="button-component"
                      type="reset"
                      render={interceptFormClick(this.onNo)}
                    >
                      No
                    </Button>
                    <Button
                      variant="primary"
                      className="button-component"
                      type="submit"
                    >
                      Yes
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

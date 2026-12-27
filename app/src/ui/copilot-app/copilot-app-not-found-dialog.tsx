import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { Link } from '../lib/antd-ui/link'
import { openExternalLink } from '../lib/open-external-link'
import { Modal } from '../lib/antd-ui/modal'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button } from '../lib/antd-ui/button'
import * as React from 'react'
import { copilotAppMarketingUrl } from '../../lib/copilot-app'

interface ICopilotAppNotFoundDialogProps {
  readonly onDismissed: () => void
  readonly showPreferencesDialog: () => void
}

/** Help the user install or configure GitHub Copilot when it cannot be found. */
export class CopilotAppNotFoundDialog extends React.Component<ICopilotAppNotFoundDialogProps> {
  private onShowPreferences = () => {
    this.props.onDismissed()
    this.props.showPreferencesDialog()
  }

  public render() {
    return (
      <ModalHost
        id="copilot-app"
        onDismissed={this.props.onDismissed}
        onSubmit={this.props.onDismissed}
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                GitHub Copilot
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
                    Couldn't find the GitHub Copilot App on your machine.
                    Experience agent-driven development built natively on GitHub
                    by{' '}
                    <Link
                      href={copilotAppMarketingUrl}
                      className="link-button-component"
                      onClick={openExternalLink}
                    >
                      downloading GitHub Copilot
                    </Link>
                    .
                  </p>
                  <p>
                    Already installed it? Let us know where in{' '}
                    <Button
                      variant="ghost"
                      className="link-button-component"
                      onClick={this.onShowPreferences}
                    >
                      Preferences
                    </Button>
                    .
                  </p>
                </Modal.Body>
                <Modal.Footer className="dialog-footer">
                  <ButtonGroup className="button-group">
                    <Button
                      variant="primary"
                      className="button-component"
                      type="submit"
                    >
                      关闭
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

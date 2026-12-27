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
import {
  cancelOnSubmit,
  interceptFormClick,
  confirmAction,
} from '../dialog/form-actions'
import * as React from 'react'

interface ICopilotDisclaimerProps {
  readonly children?: React.ReactNode

  /**
   * Invoked when the user clicks "I understand". Callers should record
   * the disclaimer-last-seen timestamp and trigger any follow-up action
   * (e.g. generating the commit message, starting conflict resolution).
   */
  readonly onAccepted: () => void

  /** Callback to use when the dialog gets closed. */
  readonly onDismissed: () => void
}

/**
 * Reusable AI-tool disclaimer popup shown the first time a user invokes
 * a Copilot-powered feature, and again every 30 days. Children are
 * slotted between the generic "Copilot is powered by AI, so mistakes
 * are possible." preamble and the "Learn more" link, e.g.
 *
 *   <CopilotDisclaimer onAccepted={…} onDismissed={…}>
 *     Review and edit the generated message carefully before use.
 *   </CopilotDisclaimer>
 *
 * The surrounding boilerplate (AI mistakes preamble + transparency
 * link) is provided here so all Copilot disclaimers stay consistent.
 */
export class CopilotDisclaimer extends React.Component<ICopilotDisclaimerProps> {
  public render() {
    const { children, onDismissed } = this.props
    return (
      <ModalHost
        onDismissed={onDismissed}
        onSubmit={this.onSubmit}
        role="alertdialog"
        ariaDescribedBy="copilot-disclaimer-body"
        className="warning"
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
                  <p id="copilot-disclaimer-body">
                    Copilot 由人工智能驱动，生成的内容可能有误。
                    {children !== undefined && <> {children}</>}{' '}
                    <Link
                      href="https://gh.io/copilot-for-desktop-transparency"
                      className="link-button-component"
                      onClick={openExternalLink}
                    >
                      了解 GitHub Desktop 中的 Copilot。
                    </Link>
                  </p>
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
                      我已了解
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

  private onSubmit = () => {
    this.props.onAccepted()
    this.props.onDismissed()
  }
}

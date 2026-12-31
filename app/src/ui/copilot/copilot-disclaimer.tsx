import { Button, Flex, Form, Typography } from 'antd'
import { dialogStyles } from '../lib/antd-theme'
import { ModalHost } from '../window/modal-host'

import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { openExternalLink } from '../lib/open-external-link'

import { cancelOnSubmit, confirmAction } from '../dialog/form-actions'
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
            <Flex className="dialog-header" style={dialogStyles.header}>
              <Typography.Title
                id={headingId}
                level={4}
                style={dialogStyles.heading}
              >
                GitHub Copilot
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
                <p id="copilot-disclaimer-body">
                  Copilot 由人工智能驱动，生成的内容可能有误。
                  {children !== undefined && <> {children}</>}{' '}
                  <Typography.Link
                    href="https://gh.io/copilot-for-desktop-transparency"
                    onClick={openExternalLink}
                  >
                    了解 GitHub Desktop 中的 Copilot。
                  </Typography.Link>
                </p>
              </Flex>
              <Flex
                className="dialog-footer button-group destructive"
                style={dialogStyles.footer}
              >
                <Button htmlType="submit" onClickCapture={cancelOnSubmit}>
                  取消
                </Button>
                <Button type="primary" onClick={confirmAction}>
                  我已了解
                </Button>
              </Flex>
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

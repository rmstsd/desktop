import { Button } from 'antd'
import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { Link } from '../lib/antd-ui/link'
import { openExternalLink } from '../lib/open-external-link'
import { Modal } from '../lib/antd-ui/modal'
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
                  <p>
                    在本机上找不到 GitHub Copilot 应用。你可以
                    <Link
                      href={copilotAppMarketingUrl}
                      className="link-button-component"
                      onClick={openExternalLink}
                    >
                      下载 GitHub Copilot
                    </Link>
                    ，体验 GitHub 原生的智能体辅助开发功能。
                  </p>
                  <p>
                    如果已安装，请在
                    <Button
                      type="text"
                      className="link-button-component"
                      onClick={this.onShowPreferences}
                    >
                      设置
                    </Button>
                    中指定应用的位置。
                  </p>
                </Modal.Body>
                <Modal.Footer className="dialog-footer">
                  <Button type="primary" htmlType="submit">关闭</Button>
                </Modal.Footer>
              </Fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }
}

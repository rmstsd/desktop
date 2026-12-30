import { Button } from 'antd'
import { Chip } from '../lib/antd-ui/chip'
import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { Modal } from '../lib/antd-ui/modal'
import { cancelOnSubmit, confirmAction } from '../dialog/form-actions'
import * as React from 'react'


import { IBYOKProvider } from '../../lib/copilot/byok'

interface IConfirmDeleteCopilotBYOKProviderDialogProps {
  readonly provider: IBYOKProvider
  readonly onConfirm: (provider: IBYOKProvider) => void
  readonly onDismissed: () => void
}

/**
 * Confirmation prompt shown before removing a BYOK Copilot provider. The
 * provider is removed from local storage and any stored secret is purged
 * from the OS keychain.
 */
export class ConfirmDeleteCopilotBYOKProviderDialog extends React.Component<IConfirmDeleteCopilotBYOKProviderDialogProps> {
  public render() {
    return (
      <ModalHost
        id="confirm-delete-copilot-byok-provider"
        onDismissed={this.props.onDismissed}
        onSubmit={this.onConfirm}
        role="alertdialog"
        ariaDescribedBy="confirm-delete-copilot-byok-provider-message"
        className="warning"
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                移除自定义提供商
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
                  <p id="confirm-delete-copilot-byok-provider-message">
                    确定要移除自定义提供商
                    <Chip
                      className="ref-component"
                      size="sm"
                      variant="soft"
                      render={props => <em {...props} />}
                    >
                      {this.props.provider.name}
                    </Chip>
                    吗？
                    {this.renderSecretConsequence()}
                  </p>
                </Modal.Body>
                <Modal.Footer className="dialog-footer button-group destructive">
                  <Button htmlType="submit" onClickCapture={cancelOnSubmit}>
                    取消
                  </Button>
                  <Button type="primary" onClick={confirmAction}>移除</Button>
                </Modal.Footer>
              </Fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private renderSecretConsequence() {
    switch (this.props.provider.authKind) {
      case 'apiKey':
        return '系统钥匙串中保存的 API 密钥也会一并删除。'
      case 'bearer':
        return '系统钥匙串中保存的 Bearer 令牌也会一并删除。'
      case 'none':
        return '为该提供商配置的所有模型都将无法使用。'
    }
  }

  private onConfirm = () => {
    this.props.onConfirm(this.props.provider)
    this.props.onDismissed()
  }
}

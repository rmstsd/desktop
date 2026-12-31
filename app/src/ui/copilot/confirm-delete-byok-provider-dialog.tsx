import { Button, Flex, Form, Typography } from 'antd'
import { dialogStyles } from '../lib/antd-theme'
import { ModalHost } from '../window/modal-host'

import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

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
            <Flex className="dialog-header" style={dialogStyles.header}>
              <Typography.Title
                id={headingId}
                level={4}
                style={dialogStyles.heading}
              >
                移除自定义提供商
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
                <p id="confirm-delete-copilot-byok-provider-message">
                  确定要移除自定义提供商
                  <em>{this.props.provider.name}</em>
                  吗？
                  {this.renderSecretConsequence()}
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
                  移除
                </Button>
              </Flex>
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

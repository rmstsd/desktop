import { Button, Flex, Form, Tag, Typography } from 'antd'
import { ModalHost } from '../window/modal-host'
import { desktopToken as token } from '../lib/antd-theme'
import { SettingsList } from '../lib/settings-list'
import * as React from 'react'
import { isLocalBaseUrl, type IBYOKProvider } from '../../lib/copilot/byok'

import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'

interface ICopilotCustomProvidersDialogProps {
  readonly providers: ReadonlyArray<IBYOKProvider>
  readonly onAddProvider: () => void
  readonly onEditProvider: (provider: IBYOKProvider) => void
  readonly onDeleteProvider: (provider: IBYOKProvider) => void
  readonly onDismissed: () => void
}

/** Dialog for managing custom Copilot model providers. */
export class CopilotCustomProvidersDialog extends React.Component<ICopilotCustomProvidersDialogProps> {
  public render() {
    return (
      <ModalHost
        id="copilot-custom-providers-dialog"
        onDismissed={this.props.onDismissed}
        onSubmit={this.props.onDismissed}
        className="copilot-settings-dialog"
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Flex
              className="dialog-header"
              align="center"
              gap={token.marginXS}
              style={{
                padding: `${token.paddingSM}px ${token.paddingLG}px`,
                height: 'auto',
              }}
            >
              <Typography.Title
                level={5}
                id={headingId}
                style={{ margin: 0, flex: 1, minWidth: 0 }}
              >
                自定义提供商
              </Typography.Title>
              <Button
                type="text"
                size="small"
                className="close"
                onClick={dismiss}
                title="关闭"
              >
                <Octicon symbol={octicons.x} />
              </Button>
            </Flex>
            <Form layout="vertical" onFinish={() => submit()} onReset={dismiss}>
              <Flex
                className="dialog-content copilot-custom-provider-settings"
                vertical={true}
                gap={token.marginSM}
                style={{
                  padding: token.paddingLG,
                  paddingTop: token.paddingXS,
                  minWidth: 0,
                }}
              >
                <SettingsList
                  className="copilot-provider-list"
                  rowCount={this.props.providers.length}
                  getRow={index =>
                    this.getProviderRow(this.props.providers[index])
                  }
                  empty={
                    <Typography.Text
                      type="secondary"
                      className="copilot-byok-empty"
                    >
                      添加自定义提供商后，你可以使用自己的 API 密钥连接兼容
                      OpenAI 的服务、Azure、Anthropic 或 Ollama 等本地服务。
                    </Typography.Text>
                  }
                />
                <Button
                  onClick={this.props.onAddProvider}
                  style={{ alignSelf: 'start' }}
                >
                  添加提供商…
                </Button>
              </Flex>
              <Flex
                className="dialog-footer"
                justify="end"
                style={{
                  padding: `${token.paddingSM}px ${token.paddingLG}px`,
                  background: token.colorBgLayout,
                  borderTop: `${token.lineWidth}px solid ${token.colorBorderSecondary}`,
                }}
              >
                <Button type="primary" htmlType="submit">
                  完成
                </Button>
              </Flex>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private getProviderRow(provider: IBYOKProvider) {
    const modelLabel = `${provider.models.length} 个模型`
    const isLocal = isLocalBaseUrl(provider.baseUrl)

    return {
      key: provider.id,
      title: provider.name,
      badge: isLocal && <Tag color="processing">本地</Tag>,
      description: `${this.formatProviderType(provider)} · ${modelLabel}`,
      actions: [
        {
          title: `编辑“${provider.name}”`,
          icon: octicons.pencil,
          onClick: () => this.props.onEditProvider(provider),
        },
        {
          title: `移除“${provider.name}”`,
          icon: octicons.trash,
          onClick: () => this.props.onDeleteProvider(provider),
        },
      ],
    }
  }

  private formatProviderType(provider: IBYOKProvider): string {
    switch (provider.type) {
      case 'openai':
        return '兼容 OpenAI'
      case 'azure':
        return 'Azure'
      case 'anthropic':
        return 'Anthropic'
    }
  }
}

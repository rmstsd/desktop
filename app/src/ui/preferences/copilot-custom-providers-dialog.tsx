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
                {__DARWIN__ ? 'Custom Providers' : 'Custom providers'}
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
                      Add a custom provider to use your own API keys with
                      OpenAI-compatible endpoints, Azure, Anthropic, or local
                      providers like Ollama.
                    </Typography.Text>
                  }
                />
                <Button
                  onClick={this.props.onAddProvider}
                  style={{ alignSelf: 'start' }}
                >
                  {__DARWIN__ ? 'Add Provider…' : 'Add provider…'}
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
                  Done
                </Button>
              </Flex>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private getProviderRow(provider: IBYOKProvider) {
    const modelCount = provider.models.length
    const modelLabel = modelCount === 1 ? '1 model' : `${modelCount} models`
    const isLocal = isLocalBaseUrl(provider.baseUrl)

    return {
      key: provider.id,
      title: provider.name,
      badge: isLocal && <Tag color="processing">Local</Tag>,
      description: `${this.formatProviderType(provider)} · ${modelLabel}`,
      actions: [
        {
          title: `Edit ${provider.name}`,
          icon: octicons.pencil,
          onClick: () => this.props.onEditProvider(provider),
        },
        {
          title: `Remove ${provider.name}`,
          icon: octicons.trash,
          onClick: () => this.props.onDeleteProvider(provider),
        },
      ],
    }
  }

  private formatProviderType(provider: IBYOKProvider): string {
    switch (provider.type) {
      case 'openai':
        return 'OpenAI-compatible'
      case 'azure':
        return 'Azure'
      case 'anthropic':
        return 'Anthropic'
    }
  }
}

import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { x as closeIcon } from '../octicons/octicons.generated'

import { controlAttributes } from '../lib/aria-types'
import { Modal } from '../lib/antd-ui/modal'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button as HeroButton } from '../lib/antd-ui/button'
import { Chip } from '../lib/antd-ui/chip'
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
  private onAddProviderClick = () => this.props.onAddProvider()

  private onEditProviderClick = (provider: IBYOKProvider) => () =>
    this.props.onEditProvider(provider)

  private onDeleteProviderClick = (provider: IBYOKProvider) => () =>
    this.props.onDeleteProvider(provider)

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
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                {__DARWIN__ ? 'Custom Providers' : 'Custom providers'}
              </Modal.Heading>
              <HeroButton
                variant="ghost"
                size="sm"
                className="close"
                onPress={dismiss}
              >
                <span className="sr-only">关闭</span>
                <Octicon symbol={closeIcon} />
              </HeroButton>
            </Modal.Header>
            <Form onSubmit={submit} onReset={dismiss}>
              <Fieldset>
                <Modal.Body className="dialog-content">
                  <div className="copilot-section">
                    {this.renderProviders()}
                    <HeroButton
                      variant="secondary"
                      className="button-component"
                      onClick={this.onAddProviderClick}
                    >
                      {__DARWIN__ ? 'Add Provider…' : 'Add provider…'}
                    </HeroButton>
                  </div>
                </Modal.Body>
                <Modal.Footer className="dialog-footer">
                  <ButtonGroup className="button-group">
                    <HeroButton
                      variant="primary"
                      className="button-component"
                      type="submit"
                    >
                      Done
                    </HeroButton>
                  </ButtonGroup>
                </Modal.Footer>
              </Fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private renderProviders(): React.JSX.Element {
    if (this.props.providers.length === 0) {
      return (
        <p className="copilot-byok-empty">
          Add a custom provider to use your own API keys with OpenAI-compatible
          endpoints, Azure, Anthropic, or local providers like Ollama.
        </p>
      )
    }

    return (
      <ul className="copilot-byok-entry-list">
        {this.props.providers.map(this.renderProvider)}
      </ul>
    )
  }

  private renderProvider = (provider: IBYOKProvider) => {
    const modelCount = provider.models.length
    const modelLabel = modelCount === 1 ? '1 model' : `${modelCount} models`
    const isLocal = isLocalBaseUrl(provider.baseUrl)

    return (
      <li key={provider.id} className="copilot-byok-entry">
        <div className="copilot-byok-entry-info">
          <div className="copilot-byok-entry-title">
            <span>{provider.name}</span>
            {isLocal && (
              <Chip
                color="accent"
                size="sm"
                variant="soft"
                className="copilot-byok-provider-badge"
              >
                Local
              </Chip>
            )}
          </div>
          <span className="copilot-byok-entry-meta">
            {this.formatProviderType(provider)} · {modelLabel}
          </span>
        </div>
        <div className="copilot-byok-entry-actions">
          <HeroButton
            variant="secondary"
            className="button-component"
            onClick={this.onEditProviderClick(provider)}
            {...controlAttributes({ label: `Edit ${provider.name}` })}
          >
            <Octicon symbol={octicons.pencil} />
          </HeroButton>
          <HeroButton
            variant="secondary"
            className="button-component"
            onClick={this.onDeleteProviderClick(provider)}
            {...controlAttributes({ label: `Remove ${provider.name}` })}
          >
            <Octicon symbol={octicons.trash} />
          </HeroButton>
        </div>
      </li>
    )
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

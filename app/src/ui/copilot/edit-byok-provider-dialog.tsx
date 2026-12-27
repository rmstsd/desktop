import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { x as closeIcon } from '../octicons/octicons.generated'

import { showEditMenu } from '../lib/edit-menu'
import { TextField } from '../lib/antd-ui/textfield'
import { Input } from '../lib/antd-ui/input'
import { controlAttributes } from '../lib/aria-types'
import { ListBox } from '../lib/antd-ui/list-box'
import { Select } from '../lib/antd-ui/select'
import { Label } from '../lib/antd-ui/label'
import { Alert } from '../lib/antd-ui/alert'
import { Modal } from '../lib/antd-ui/modal'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button as HeroButton } from '../lib/antd-ui/button'
import { Fieldset } from '../lib/antd-ui/fieldset'
import * as React from 'react'

import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'
import {
  IBYOKProvider,
  IBYOKModel,
  BYOKProviderType,
  BYOKAuthKind,
  BYOKWireApi,
  isValidBYOKBaseUrl,
  requiresNewBYOKSecret,
} from '../../lib/copilot/byok'
import { formatReasoningEffort } from '../../lib/stores/copilot-store'
import { Dispatcher } from '../dispatcher'
import { PopupType } from '../../models/popup'

interface IEditCopilotBYOKProviderDialogProps {
  readonly dispatcher: Dispatcher
  /** Provider to edit, or `null` when adding a new one. */
  readonly provider: IBYOKProvider | null
  readonly onSave: (
    provider: IBYOKProvider,
    secret: string | null | undefined
  ) => void
  readonly onDismissed: () => void
}

interface IEditCopilotBYOKProviderDialogState {
  readonly name: string
  readonly type: BYOKProviderType
  readonly baseUrl: string
  readonly wireApi: BYOKWireApi
  readonly azureApiVersion: string
  readonly authKind: BYOKAuthKind
  /**
   * The secret as entered by the user. Empty string while editing means "do
   * not change the stored secret".
   */
  readonly secret: string
  /**
   * Per-provider request timeout in seconds, as a string so the field can be
   * empty (meaning "use the default").
   */
  readonly requestTimeoutSeconds: string
  readonly models: ReadonlyArray<IBYOKModel>
  readonly errorMessage: string | null
}

/**
 * Dialog used to add or edit a single BYOK Copilot provider, including its
 * model list and (separately stored) secret.
 */
interface IModelRowProps {
  readonly index: number
  readonly model: IBYOKModel
  readonly onEdit: (index: number) => void
  readonly onRemove: (index: number) => void
}

class ModelRow extends React.Component<IModelRowProps> {
  public render() {
    const { model } = this.props
    const heading =
      model.name.trim() !== ''
        ? model.name
        : model.id !== ''
          ? model.id
          : 'Untitled model'
    const reasoningLabel =
      model.reasoningEffort !== undefined
        ? `Reasoning: ${formatReasoningEffort(model.reasoningEffort)}`
        : null
    return (
      <li className="copilot-byok-entry">
        <div className="copilot-byok-entry-info">
          <div className="copilot-byok-entry-title">
            <span>{heading}</span>
          </div>
          <span className="copilot-byok-entry-meta">
            <code>{model.id || '—'}</code>
            {reasoningLabel !== null ? ` · ${reasoningLabel}` : ''}
          </span>
        </div>
        <div className="copilot-byok-entry-actions">
          <HeroButton
            variant="secondary"
            className="button-component"
            onClick={this.onEdit}
            {...controlAttributes({ label: `Edit ${heading}` })}
          >
            <Octicon symbol={octicons.pencil} />
          </HeroButton>
          <HeroButton
            variant="secondary"
            className="button-component"
            onClick={this.onRemove}
            {...controlAttributes({ label: `Remove ${heading}` })}
          >
            <Octicon symbol={octicons.trash} />
          </HeroButton>
        </div>
      </li>
    )
  }

  private onEdit = () => this.props.onEdit(this.props.index)
  private onRemove = () => this.props.onRemove(this.props.index)
}

/**
 * Returns a hint URL appropriate for the given provider type, used as the
 * placeholder in the Base URL field.
 */
function getBaseUrlPlaceholder(type: BYOKProviderType): string {
  switch (type) {
    case 'openai':
      return 'https://api.openai.com/v1'
    case 'azure':
      return 'https://<resource>.openai.azure.com/'
    case 'anthropic':
      return 'https://api.anthropic.com'
  }
}
export class EditCopilotBYOKProviderDialog extends React.Component<
  IEditCopilotBYOKProviderDialogProps,
  IEditCopilotBYOKProviderDialogState
> {
  public constructor(props: IEditCopilotBYOKProviderDialogProps) {
    super(props)

    const provider = props.provider

    this.state = {
      name: provider?.name ?? '',
      type: provider?.type ?? 'openai',
      baseUrl: provider?.baseUrl ?? '',
      wireApi: provider?.wireApi ?? 'completions',
      azureApiVersion: provider?.azureApiVersion ?? '',
      authKind: provider?.authKind ?? 'apiKey',
      secret: '',
      requestTimeoutSeconds:
        provider?.requestTimeoutSeconds !== undefined
          ? String(provider.requestTimeoutSeconds)
          : '',
      models: provider ? [...provider.models] : [],
      errorMessage: null,
    }
  }

  public render() {
    const isEditing = this.props.provider !== null
    const title = isEditing
      ? __DARWIN__
        ? 'Edit Custom Provider'
        : 'Edit custom provider'
      : __DARWIN__
        ? 'Add Custom Provider'
        : 'Add custom provider'

    return (
      <ModalHost
        id="edit-copilot-byok-provider"
        onDismissed={this.props.onDismissed}
        onSubmit={this.onSubmit}
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                {title}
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
                {this.state.errorMessage !== null && (
                  <Alert
                    status="danger"
                    className="dialog-banner dialog-error"
                    role="alert"
                  >
                    <Octicon symbol={octicons.stop} />
                    <Alert.Content>{this.state.errorMessage}</Alert.Content>
                  </Alert>
                )}
                <Modal.Body className="dialog-content">
                  {this.renderProviderSection()}
                  {this.renderAuthenticationSection(isEditing)}
                  {this.renderModelsSection()}
                </Modal.Body>
                <Modal.Footer className="dialog-footer">
                  <ButtonGroup className="button-group">
                    <HeroButton
                      variant="secondary"
                      className="button-component"
                      type="reset"
                    >
                      取消
                    </HeroButton>
                    <HeroButton
                      variant="primary"
                      className="button-component"
                      type="submit"
                    >
                      {isEditing ? 'Save' : 'Add'}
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

  private renderProviderSection() {
    return (
      <Fieldset className="copilot-byok-fieldset">
        <Fieldset.Legend>Provider</Fieldset.Legend>
        <div className="row-component">
          <TextField
            className="text-box-component"
            onChange={this.onNameChanged}
            autoFocus
            isRequired
            value={this.state.name}
          >
            <Label>Name</Label>
            <Input
              placeholder="My provider"
              spellCheck={false}
              onContextMenu={showEditMenu}
            />
          </TextField>
        </div>
        <div className="row-component">
          <Select
            className="select-component"
            value={this.state.type ?? null}
            onChange={key => {
              if (key !== null) {
                this.onTypeChanged(String(key))
              }
            }}
          >
            <Label>Type</Label>
            <Select.Trigger>
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                <ListBox.Item
                  id={String('openai')}
                  textValue="OpenAI / OpenAI-compatible"
                >
                  OpenAI / OpenAI-compatible
                  <ListBox.ItemIndicator />
                </ListBox.Item>
                <ListBox.Item id={String('azure')} textValue="Azure">
                  Azure
                  <ListBox.ItemIndicator />
                </ListBox.Item>
                <ListBox.Item id={String('anthropic')} textValue="Anthropic">
                  Anthropic
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              </ListBox>
            </Select.Popover>
          </Select>
        </div>
        <div className="row-component">
          <TextField
            className="text-box-component"
            onChange={this.onBaseUrlChanged}
            isRequired
            value={this.state.baseUrl}
          >
            <Label>{__DARWIN__ ? 'Base URL' : 'Base URL'}</Label>
            <Input
              placeholder={getBaseUrlPlaceholder(this.state.type)}
              spellCheck={false}
              onContextMenu={showEditMenu}
            />
          </TextField>
        </div>
        {this.state.type === 'openai' && (
          <div className="row-component">
            <Select
              className="select-component"
              value={this.state.wireApi ?? null}
              onChange={key => {
                if (key !== null) {
                  this.onWireApiChanged(String(key))
                }
              }}
            >
              <Label>{__DARWIN__ ? 'API Format' : 'API format'}</Label>
              <Select.Trigger>
                <Select.Value />
                <Select.Indicator />
              </Select.Trigger>
              <Select.Popover>
                <ListBox>
                  <ListBox.Item
                    id={String('completions')}
                    textValue="Chat completions (default)"
                  >
                    Chat completions (default)
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                  <ListBox.Item
                    id={String('responses')}
                    textValue="Responses (GPT-5 series)"
                  >
                    Responses (GPT-5 series)
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                </ListBox>
              </Select.Popover>
            </Select>
          </div>
        )}
        {this.state.type === 'azure' && (
          <div className="row-component">
            <TextField
              className="text-box-component"
              onChange={this.onAzureApiVersionChanged}
              value={this.state.azureApiVersion}
            >
              <Label>
                {__DARWIN__ ? 'Azure API Version' : 'Azure API version'}
              </Label>
              <Input
                placeholder="2024-10-21"
                spellCheck={false}
                onContextMenu={showEditMenu}
              />
            </TextField>
          </div>
        )}
        <div className="row-component">
          <TextField
            className="text-box-component"
            onChange={this.onRequestTimeoutChanged}
            value={this.state.requestTimeoutSeconds}
          >
            <Label>
              {__DARWIN__
                ? 'Request Timeout (seconds)'
                : 'Request timeout (seconds)'}
            </Label>
            <Input
              placeholder="60"
              spellCheck={false}
              onContextMenu={showEditMenu}
            />
          </TextField>
        </div>
      </Fieldset>
    )
  }

  private renderAuthenticationSection(isEditing: boolean) {
    return (
      <Fieldset className="copilot-byok-fieldset">
        <div className="row-component">
          <Select
            className="select-component"
            value={this.state.authKind ?? null}
            onChange={key => {
              if (key !== null) {
                this.onAuthKindChanged(String(key))
              }
            }}
          >
            <Label>Authentication</Label>
            <Select.Trigger>
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                <ListBox.Item id={String('apiKey')} textValue="API key">
                  API key
                  <ListBox.ItemIndicator />
                </ListBox.Item>
                <ListBox.Item id={String('bearer')} textValue="Bearer token">
                  Bearer token
                  <ListBox.ItemIndicator />
                </ListBox.Item>
                <ListBox.Item id={String('none')} textValue="None">
                  None
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              </ListBox>
            </Select.Popover>
          </Select>
        </div>
        {this.state.authKind !== 'none' && (
          <div className="row-component">
            <TextField
              className="text-box-component"
              type="password"
              onChange={this.onSecretChanged}
              value={this.state.secret}
            >
              <Label>
                {this.state.authKind === 'bearer' ? 'Bearer token' : 'API key'}
              </Label>
              <Input
                placeholder={isEditing ? '(unchanged)' : ''}
                spellCheck={false}
                onContextMenu={showEditMenu}
              />
            </TextField>
          </div>
        )}
        {this.state.authKind === 'none' && (
          <p className="copilot-byok-section-hint">
            No credentials will be sent with requests to this provider.
          </p>
        )}
      </Fieldset>
    )
  }

  private renderModelsSection() {
    return (
      <Fieldset className="copilot-byok-fieldset copilot-byok-models">
        <Fieldset.Legend>Models</Fieldset.Legend>
        <p className="copilot-byok-section-hint">
          Tell Desktop which models this provider offers. Each one will appear
          in the model picker for Copilot features.
        </p>
        {this.state.models.length === 0 ? (
          <p className="copilot-byok-empty">
            No models yet. Add at least one to use this provider.
          </p>
        ) : (
          <ul className="copilot-byok-entry-list">
            {this.state.models.map((m, i) => (
              <ModelRow
                key={i}
                index={i}
                model={m}
                onEdit={this.onEditModel}
                onRemove={this.onRemoveModel}
              />
            ))}
          </ul>
        )}
        <HeroButton
          variant="secondary"
          className="button-component"
          onClick={this.onAddModel}
        >
          {__DARWIN__ ? 'Add Model…' : 'Add model…'}
        </HeroButton>
      </Fieldset>
    )
  }

  private onNameChanged = (name: string) => this.setState({ name })

  private onTypeChanged = (value: string) => {
    this.setState({ type: value as BYOKProviderType })
  }

  private onBaseUrlChanged = (baseUrl: string) => this.setState({ baseUrl })

  private onWireApiChanged = (value: string) => {
    this.setState({ wireApi: value as BYOKWireApi })
  }

  private onAzureApiVersionChanged = (azureApiVersion: string) =>
    this.setState({ azureApiVersion })

  private onAuthKindChanged = (value: string) => {
    this.setState({ authKind: value as BYOKAuthKind })
  }

  private onSecretChanged = (secret: string) => this.setState({ secret })

  private onRequestTimeoutChanged = (requestTimeoutSeconds: string) =>
    this.setState({ requestTimeoutSeconds })

  private onAddModel = () => {
    this.openModelDialog(null)
  }

  private onEditModel = (index: number) => {
    this.openModelDialog(index)
  }

  private openModelDialog(index: number | null) {
    const model = index !== null ? this.state.models[index] : null
    const otherModelIds = this.state.models
      .filter((_, i) => i !== index)
      .map(m => m.id.trim())
      .filter(id => id !== '')
    this.props.dispatcher.showPopup({
      type: PopupType.EditCopilotBYOKModel,
      model,
      otherModelIds,
      onSave: saved => this.onModelSaved(index, saved),
    })
  }

  private onModelSaved = (index: number | null, model: IBYOKModel) => {
    this.setState(state => {
      const models =
        index !== null
          ? state.models.map((m, i) => (i === index ? model : m))
          : [...state.models, model]
      return { models }
    })
  }

  private onRemoveModel = (index: number) => {
    this.setState(state => ({
      models: state.models.filter((_, i) => i !== index),
    }))
  }

  private onSubmit = () => {
    const validationError = this.validate()
    if (validationError !== null) {
      this.setState({ errorMessage: validationError })
      return
    }

    const existing = this.props.provider
    const id = existing?.id ?? crypto.randomUUID()
    const trimmedModels = this.state.models
      .filter(m => m.id.trim() !== '')
      .map(m => ({
        id: m.id.trim(),
        name: m.name.trim() === '' ? m.id.trim() : m.name.trim(),
        ...(m.reasoningEffort !== undefined
          ? { reasoningEffort: m.reasoningEffort }
          : {}),
      }))

    const provider: IBYOKProvider = {
      id,
      name: this.state.name.trim(),
      type: this.state.type,
      baseUrl: this.state.baseUrl.trim(),
      authKind: this.state.authKind,
      models: trimmedModels,
      ...(this.state.type === 'openai' ? { wireApi: this.state.wireApi } : {}),
      ...(this.state.type === 'azure' &&
      this.state.azureApiVersion.trim() !== ''
        ? { azureApiVersion: this.state.azureApiVersion.trim() }
        : {}),
      ...(this.state.requestTimeoutSeconds.trim() !== ''
        ? {
            requestTimeoutSeconds: Number(
              this.state.requestTimeoutSeconds.trim()
            ),
          }
        : {}),
    }

    // Distinguish "user typed a new secret" from "leave alone" (edit-only).
    const secret =
      this.state.authKind === 'none'
        ? null
        : this.state.secret.length > 0
          ? this.state.secret
          : existing === null
            ? null
            : undefined

    this.props.onSave(provider, secret)
    this.props.onDismissed()
  }

  private validate(): string | null {
    if (this.state.name.trim() === '') {
      return 'Please enter a name.'
    }

    const trimmedUrl = this.state.baseUrl.trim()
    if (trimmedUrl === '') {
      return 'Please enter a base URL.'
    }
    if (!isValidBYOKBaseUrl(trimmedUrl)) {
      return 'Base URL must be an https URL, or an http URL pointing at the local machine.'
    }

    const trimmedModels = this.state.models.filter(m => m.id.trim() !== '')
    if (trimmedModels.length === 0) {
      return 'Please add at least one model.'
    }

    const ids = new Set<string>()
    for (const model of trimmedModels) {
      const id = model.id.trim()
      if (ids.has(id)) {
        return `Duplicate model ID '${id}'.`
      }
      ids.add(id)
    }

    const existing = this.props.provider
    if (
      this.state.secret.length === 0 &&
      requiresNewBYOKSecret(this.state.authKind, existing)
    ) {
      return this.state.authKind === 'bearer'
        ? 'Please enter a bearer token.'
        : 'Please enter an API key.'
    }

    const trimmedTimeout = this.state.requestTimeoutSeconds.trim()
    if (trimmedTimeout !== '') {
      const timeout = Number(trimmedTimeout)
      if (!Number.isFinite(timeout) || timeout <= 0) {
        return 'Request timeout must be a positive number of seconds.'
      }
    }

    return null
  }
}

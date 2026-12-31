import { Alert, Button, Flex, Form, Input, Select, Typography } from 'antd'
import {
  desktopToken as token,
  dialogStyles,
  formStyles,
} from '../lib/antd-theme'
import { ModalHost } from '../window/modal-host'

import { SettingsList } from '../lib/settings-list'
import { x as closeIcon } from '../octicons/octicons.generated'

import { showEditMenu } from '../lib/edit-menu'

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
    const title = isEditing ? '编辑自定义提供商' : '添加自定义提供商'

    return (
      <ModalHost
        id="edit-copilot-byok-provider"
        onDismissed={this.props.onDismissed}
        onSubmit={this.onSubmit}
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Flex className="dialog-header" style={dialogStyles.header}>
              <Typography.Title
                id={headingId}
                level={4}
                style={dialogStyles.heading}
              >
                {title}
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
              {this.state.errorMessage !== null && (
                <Alert
                  type="error"
                  showIcon
                  description={this.state.errorMessage}
                />
              )}
              <Flex
                className="dialog-content"
                vertical
                style={dialogStyles.body}
              >
                {this.renderProviderSection()}
                {this.renderAuthenticationSection()}
                {this.renderModelsSection()}
              </Flex>
              <Flex className="dialog-footer" style={dialogStyles.footer}>
                <Button htmlType="reset">取消</Button>
                <Button type="primary" htmlType="submit">
                  {isEditing ? '保存' : '添加'}
                </Button>
              </Flex>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private renderProviderSection() {
    return (
      <fieldset className="copilot-byok-fieldset" style={formStyles.fieldset}>
        <legend style={formStyles.legend}>提供商</legend>
        <div className="row-component copilot-provider-name-field">
          <Form.Item
            layout="vertical"
            label="名称"
            htmlFor="edit-byok-provider-dialog-name"
            style={formStyles.item}
          >
            <Input
              placeholder="我的提供商"
              spellCheck={false}
              onContextMenu={showEditMenu}
              autoFocus
              value={this.state.name}
              onChange={event => this.onNameChanged(event.currentTarget.value)}
              id="edit-byok-provider-dialog-name"
            />
          </Form.Item>
        </div>
        <Form.Item
          className="copilot-provider-type-field"
          label="类型"
          htmlFor="copilot-provider-type"
          style={{ marginBottom: token.marginXS }}
        >
          <Select
            id="copilot-provider-type"
            size="small"
            value={this.state.type}
            onChange={this.onTypeChanged}
            options={[
              { value: 'openai', label: 'OpenAI 或兼容服务' },
              { value: 'azure', label: 'Azure' },
              { value: 'anthropic', label: 'Anthropic' },
            ]}
          />
        </Form.Item>
        <div className="row-component copilot-provider-url-field">
          <Form.Item
            layout="vertical"
            label="基础 URL"
            htmlFor="edit-byok-provider-dialog-base-url"
            style={formStyles.item}
          >
            <Input
              placeholder={getBaseUrlPlaceholder(this.state.type)}
              spellCheck={false}
              onContextMenu={showEditMenu}
              value={this.state.baseUrl}
              onChange={event =>
                this.onBaseUrlChanged(event.currentTarget.value)
              }
              id="edit-byok-provider-dialog-base-url"
            />
          </Form.Item>
        </div>
        {this.state.type === 'openai' && (
          <Form.Item
            className="copilot-provider-api-field"
            label="API 格式"
            htmlFor="copilot-provider-api"
            style={{ marginBottom: token.marginXS }}
          >
            <Select
              id="copilot-provider-api"
              size="small"
              value={this.state.wireApi}
              onChange={this.onWireApiChanged}
              options={[
                { value: 'completions', label: 'Chat Completions（默认）' },
                { value: 'responses', label: 'Responses（GPT-5 系列）' },
              ]}
            />
          </Form.Item>
        )}
        {this.state.type === 'azure' && (
          <div className="row-component copilot-azure-version-field">
            <Form.Item
              layout="vertical"
              label="Azure API 版本"
              htmlFor="edit-byok-provider-dialog-azure-api-version"
              style={formStyles.item}
            >
              <Input
                placeholder="2024-10-21"
                spellCheck={false}
                onContextMenu={showEditMenu}
                value={this.state.azureApiVersion}
                onChange={event =>
                  this.onAzureApiVersionChanged(event.currentTarget.value)
                }
                id="edit-byok-provider-dialog-azure-api-version"
              />
            </Form.Item>
          </div>
        )}
        <div className="row-component copilot-provider-timeout-field">
          <Form.Item
            layout="vertical"
            label="请求超时时间（秒）"
            htmlFor="edit-byok-provider-dialog-request-timeout"
            style={formStyles.item}
          >
            <Input
              placeholder="60"
              spellCheck={false}
              onContextMenu={showEditMenu}
              value={this.state.requestTimeoutSeconds}
              onChange={event =>
                this.onRequestTimeoutChanged(event.currentTarget.value)
              }
              id="edit-byok-provider-dialog-request-timeout"
            />
          </Form.Item>
        </div>
      </fieldset>
    )
  }

  private renderAuthenticationSection() {
    const requiresSecret = requiresNewBYOKSecret(
      this.state.authKind,
      this.props.provider
    )

    return (
      <fieldset className="copilot-byok-fieldset" style={formStyles.fieldset}>
        <Form.Item
          className="copilot-provider-auth-field"
          label="身份验证方式"
          htmlFor="copilot-provider-auth"
          style={{ marginBottom: token.marginXS }}
        >
          <Select
            id="copilot-provider-auth"
            size="small"
            value={this.state.authKind}
            onChange={this.onAuthKindChanged}
            options={[
              { value: 'apiKey', label: 'API 密钥' },
              { value: 'bearer', label: 'Bearer 令牌' },
              { value: 'none', label: '无需验证' },
            ]}
          />
        </Form.Item>
        {this.state.authKind !== 'none' && (
          <div className="row-component copilot-provider-credential-field">
            <Form.Item
              layout="vertical"
              label={
                this.state.authKind === 'bearer' ? 'Bearer 令牌' : 'API 密钥'
              }
              htmlFor="edit-byok-provider-dialog-secret"
              style={formStyles.item}
            >
              <Input
                type="password"
                placeholder={requiresSecret ? '' : '留空则保持不变'}
                spellCheck={false}
                onContextMenu={showEditMenu}
                value={this.state.secret}
                onChange={event =>
                  this.onSecretChanged(event.currentTarget.value)
                }
                id="edit-byok-provider-dialog-secret"
              />
            </Form.Item>
          </div>
        )}
        {this.state.authKind === 'none' && (
          <p className="copilot-byok-section-hint">
            向该提供商发送请求时不会附带凭据。
          </p>
        )}
      </fieldset>
    )
  }

  private renderModelsSection() {
    return (
      <fieldset
        className="copilot-byok-fieldset copilot-byok-models"
        style={formStyles.fieldset}
      >
        <legend style={formStyles.legend}>模型</legend>
        <p className="copilot-byok-section-hint">
          添加该提供商支持的模型后，即可在 Copilot 的模型列表中选择它们。
        </p>
        <Flex className="copilot-model-settings" vertical gap={token.marginXS}>
          <SettingsList
            className="copilot-model-list"
            rowCount={this.state.models.length}
            maxRows={4}
            getRow={this.getModelRow}
            empty={
              <p className="copilot-byok-empty">
                尚未添加模型。请至少添加一个模型才能使用该提供商。
              </p>
            }
          />
          <Button onClick={this.onAddModel} style={{ alignSelf: 'start' }}>
            添加模型…
          </Button>
        </Flex>
      </fieldset>
    )
  }

  private onNameChanged = (name: string) => this.setState({ name })

  private onTypeChanged = (type: BYOKProviderType) => this.setState({ type })

  private onBaseUrlChanged = (baseUrl: string) => this.setState({ baseUrl })

  private onWireApiChanged = (wireApi: BYOKWireApi) =>
    this.setState({ wireApi })

  private onAzureApiVersionChanged = (azureApiVersion: string) =>
    this.setState({ azureApiVersion })

  private onAuthKindChanged = (authKind: BYOKAuthKind) =>
    this.setState({ authKind })

  private onSecretChanged = (secret: string) => this.setState({ secret })

  private onRequestTimeoutChanged = (requestTimeoutSeconds: string) =>
    this.setState({ requestTimeoutSeconds })

  private onAddModel = () => {
    this.openModelDialog(null)
  }

  private getModelRow = (index: number) => {
    const model = this.state.models[index]
    const title = model.name.trim() || model.id || '未命名模型'
    return {
      key: model.id,
      title,
      description: (
        <>
          <code>{model.id || '—'}</code>
          {model.reasoningEffort !== undefined &&
            ` · 推理强度为${formatReasoningEffort(model.reasoningEffort)}`}
        </>
      ),
      actions: [
        {
          title: `编辑“${title}”`,
          icon: octicons.pencil,
          onClick: () => this.openModelDialog(index),
        },
        {
          title: `移除“${title}”`,
          icon: octicons.trash,
          onClick: () => this.onRemoveModel(index),
        },
      ],
    }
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
      return '请输入提供商名称。'
    }

    const trimmedUrl = this.state.baseUrl.trim()
    if (trimmedUrl === '') {
      return '请输入基础 URL。'
    }
    if (!isValidBYOKBaseUrl(trimmedUrl)) {
      return '基础 URL 必须使用 HTTPS。只有指向本机的地址可以使用 HTTP。'
    }

    const trimmedModels = this.state.models.filter(m => m.id.trim() !== '')
    if (trimmedModels.length === 0) {
      return '请至少添加一个模型。'
    }

    const ids = new Set<string>()
    for (const model of trimmedModels) {
      const id = model.id.trim()
      if (ids.has(id)) {
        return `模型标识符“${id}”重复。`
      }
      ids.add(id)
    }

    const existing = this.props.provider
    if (
      this.state.secret.length === 0 &&
      requiresNewBYOKSecret(this.state.authKind, existing)
    ) {
      return this.state.authKind === 'bearer'
        ? '请输入 Bearer 令牌。'
        : '请输入 API 密钥。'
    }

    const trimmedTimeout = this.state.requestTimeoutSeconds.trim()
    if (trimmedTimeout !== '') {
      const timeout = Number(trimmedTimeout)
      if (!Number.isFinite(timeout) || timeout <= 0) {
        return '请求超时时间必须大于 0 秒。'
      }
    }

    return null
  }
}

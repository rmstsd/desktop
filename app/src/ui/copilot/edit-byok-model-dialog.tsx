import { Alert, Button, Flex, Form, Input, Select, Typography } from 'antd'
import { dialogStyles, formStyles } from '../lib/antd-theme'
import { ModalHost } from '../window/modal-host'

import { x as closeIcon } from '../octicons/octicons.generated'

import { showEditMenu } from '../lib/edit-menu'

import { Octicon } from '../octicons'

import * as React from 'react'

import { IBYOKModel } from '../../lib/copilot/byok'
import {
  formatReasoningEffort,
  ReasoningEffort,
  ReasoningEffortOrder,
} from '../../lib/stores/copilot-store'

const NoReasoningEffort = '__none__'

interface IEditCopilotBYOKModelDialogProps {
  /** The model being edited, or `null` when adding a new model. */
  readonly model: IBYOKModel | null
  /**
   * Existing model IDs in the same provider, used to detect duplicates.
   * Excludes the model being edited.
   */
  readonly otherModelIds: ReadonlyArray<string>
  readonly onSave: (model: IBYOKModel) => void
  readonly onDismissed: () => void
}

interface IEditCopilotBYOKModelDialogState {
  readonly id: string
  readonly name: string
  readonly reasoningEffort: ReasoningEffort | typeof NoReasoningEffort
  readonly errorMessage: string | null
}

/**
 * Add/edit dialog for a single model belonging to a BYOK Copilot provider.
 * The model is returned to the parent via the `onSave` callback prop and is
 * not persisted directly.
 */
export class EditCopilotBYOKModelDialog extends React.Component<
  IEditCopilotBYOKModelDialogProps,
  IEditCopilotBYOKModelDialogState
> {
  public constructor(props: IEditCopilotBYOKModelDialogProps) {
    super(props)
    this.state = {
      id: props.model?.id ?? '',
      name: props.model?.name ?? '',
      reasoningEffort: props.model?.reasoningEffort ?? NoReasoningEffort,
      errorMessage: null,
    }
  }

  public render() {
    const isEditing = this.props.model !== null
    const title = isEditing ? '编辑模型' : '添加模型'

    return (
      <ModalHost
        id="edit-copilot-byok-model"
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
                <div className="row-component copilot-byok-field">
                  <Form.Item
                    layout="vertical"
                    label="显示名称"
                    htmlFor="edit-byok-model-dialog-name"
                    style={formStyles.item}
                  >
                    <Input
                      placeholder="GPT-4o"
                      spellCheck={false}
                      onContextMenu={showEditMenu}
                      autoFocus
                      value={this.state.name}
                      onChange={event =>
                        this.onNameChanged(event.currentTarget.value)
                      }
                      id="edit-byok-model-dialog-name"
                    />
                  </Form.Item>
                  <p className="copilot-byok-field-hint">
                    在 Copilot 模型列表中显示的名称。
                  </p>
                </div>
                <div className="row-component copilot-byok-field">
                  <Form.Item
                    layout="vertical"
                    label="模型标识符"
                    htmlFor="edit-byok-model-dialog-id"
                    style={formStyles.item}
                  >
                    <Input
                      placeholder="gpt-4o"
                      spellCheck={false}
                      onContextMenu={showEditMenu}
                      value={this.state.id}
                      onChange={event =>
                        this.onIdChanged(event.currentTarget.value)
                      }
                      id="edit-byok-model-dialog-id"
                    />
                  </Form.Item>
                  <p className="copilot-byok-field-hint">
                    必须与提供商指定的名称完全一致，例如 <code>gpt-4o</code> 或{' '}
                    <code>llama3</code>。
                  </p>
                </div>
                <div className="row-component copilot-byok-field">
                  <Form.Item
                    label="推理强度"
                    htmlFor="copilot-model-reasoning-effort"
                    style={{ marginBottom: 0 }}
                  >
                    <Select
                      id="copilot-model-reasoning-effort"
                      size="small"
                      value={this.state.reasoningEffort}
                      onChange={this.onReasoningEffortChanged}
                      options={[
                        {
                          value: NoReasoningEffort,
                          label: '默认（由提供商决定）',
                        },
                        ...ReasoningEffortOrder.map(effort => ({
                          value: effort,
                          label: formatReasoningEffort(effort),
                        })),
                      ]}
                    />
                  </Form.Item>
                  <p className="copilot-byok-field-hint">
                    o1、o3 和 GPT-5 推理版等模型会在回答前进行推理。
                    推理强度越高，响应越慢，但处理复杂任务时回答通常更准确。
                    如果模型不支持推理，或希望由提供商决定，请保留
                    <em>默认</em>设置。
                  </p>
                </div>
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

  private onIdChanged = (id: string) => this.setState({ id })

  private onNameChanged = (name: string) => this.setState({ name })

  private onReasoningEffortChanged = (
    reasoningEffort: IEditCopilotBYOKModelDialogState['reasoningEffort']
  ) => {
    this.setState({ reasoningEffort })
  }

  private onSubmit = () => {
    const validationError = this.validate()
    if (validationError !== null) {
      this.setState({ errorMessage: validationError })
      return
    }

    const id = this.state.id.trim()
    const name = this.state.name.trim() === '' ? id : this.state.name.trim()
    const model: IBYOKModel = {
      id,
      name,
      ...(this.state.reasoningEffort !== NoReasoningEffort
        ? { reasoningEffort: this.state.reasoningEffort }
        : {}),
    }

    this.props.onSave(model)
    this.props.onDismissed()
  }

  private validate(): string | null {
    const id = this.state.id.trim()
    if (id === '') {
      return '请输入模型标识符。'
    }
    if (this.props.otherModelIds.includes(id)) {
      return `已有其他模型使用标识符“${id}”。`
    }
    return null
  }
}

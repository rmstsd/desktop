import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { x as closeIcon } from '../octicons/octicons.generated'

import { showEditMenu } from '../lib/edit-menu'
import { TextField } from '../lib/antd-ui/textfield'
import { Input } from '../lib/antd-ui/input'
import { ListBox } from '../lib/antd-ui/list-box'
import { Select } from '../lib/antd-ui/select'
import { Label } from '../lib/antd-ui/label'
import { Alert } from '../lib/antd-ui/alert'
import { stop as stopIcon } from '../octicons/octicons.generated'
import { Octicon } from '../octicons'
import { Modal } from '../lib/antd-ui/modal'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button } from '../lib/antd-ui/button'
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
    const title = isEditing
      ? __DARWIN__
        ? 'Edit Model'
        : 'Edit model'
      : __DARWIN__
        ? 'Add Model'
        : 'Add model'

    return (
      <ModalHost
        id="edit-copilot-byok-model"
        onDismissed={this.props.onDismissed}
        onSubmit={this.onSubmit}
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                {title}
              </Modal.Heading>
              <Button
                variant="ghost"
                size="sm"
                className="close"
                onPress={dismiss}
              >
                <span className="sr-only">关闭</span>
                <Octicon symbol={closeIcon} />
              </Button>
            </Modal.Header>
            <Form onSubmit={submit} onReset={dismiss}>
              <Fieldset>
                {this.state.errorMessage !== null && (
                  <Alert
                    status="danger"
                    className="dialog-banner dialog-error"
                    role="alert"
                  >
                    <Octicon symbol={stopIcon} />
                    <Alert.Content>{this.state.errorMessage}</Alert.Content>
                  </Alert>
                )}
                <Modal.Body className="dialog-content">
                  <div className="row-component copilot-byok-field">
                    <TextField
                      className="text-box-component"
                      onChange={this.onNameChanged}
                      autoFocus
                      value={this.state.name}
                    >
                      <Label>
                        {__DARWIN__ ? 'Display Name' : 'Display name'}
                      </Label>
                      <Input
                        placeholder="GPT-4o"
                        spellCheck={false}
                        onContextMenu={showEditMenu}
                      />
                    </TextField>
                    <p className="copilot-byok-field-hint">
                      The friendly name shown in the Copilot model picker.
                    </p>
                  </div>
                  <div className="row-component copilot-byok-field">
                    <TextField
                      className="text-box-component"
                      onChange={this.onIdChanged}
                      isRequired
                      value={this.state.id}
                    >
                      <Label>
                        {__DARWIN__ ? 'Model Identifier' : 'Model identifier'}
                      </Label>
                      <Input
                        placeholder="gpt-4o"
                        spellCheck={false}
                        onContextMenu={showEditMenu}
                      />
                    </TextField>
                    <p className="copilot-byok-field-hint">
                      The exact name your provider expects (e.g.{' '}
                      <code>gpt-4o</code>, <code>llama3</code>).
                    </p>
                  </div>
                  <div className="row-component copilot-byok-field">
                    <Select
                      className="select-component"
                      value={this.state.reasoningEffort ?? null}
                      onChange={key => {
                        if (key !== null) {
                          this.onReasoningEffortChanged(String(key))
                        }
                      }}
                    >
                      <Label>
                        {__DARWIN__ ? 'Reasoning Effort' : 'Reasoning effort'}
                      </Label>
                      <Select.Trigger>
                        <Select.Value />
                        <Select.Indicator />
                      </Select.Trigger>
                      <Select.Popover>
                        <ListBox>
                          <ListBox.Item
                            id={String(NoReasoningEffort)}
                            textValue="Default (provider's choice)"
                          >
                            Default (provider's choice)
                            <ListBox.ItemIndicator />
                          </ListBox.Item>
                          {ReasoningEffortOrder.map(effort => (
                            <ListBox.Item
                              key={effort}
                              id={String(effort)}
                              textValue={String(formatReasoningEffort(effort))}
                            >
                              {formatReasoningEffort(effort)}
                              <ListBox.ItemIndicator />
                            </ListBox.Item>
                          ))}
                        </ListBox>
                      </Select.Popover>
                    </Select>
                    <p className="copilot-byok-field-hint">
                      Reasoning models (o1, o3, GPT-5 reasoning variants, etc.)
                      think before responding. Higher levels are slower but
                      produce better answers on complex tasks. Leave on{' '}
                      <em>Default</em> for non-reasoning models or to let the
                      provider pick.
                    </p>
                  </div>
                </Modal.Body>
                <Modal.Footer className="dialog-footer">
                  <ButtonGroup className="button-group">
                    <Button
                      variant="secondary"
                      className="button-component"
                      type="reset"
                    >
                      取消
                    </Button>
                    <Button
                      variant="primary"
                      className="button-component"
                      type="submit"
                    >
                      {isEditing ? 'Save' : 'Add'}
                    </Button>
                  </ButtonGroup>
                </Modal.Footer>
              </Fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private onIdChanged = (id: string) => this.setState({ id })

  private onNameChanged = (name: string) => this.setState({ name })

  private onReasoningEffortChanged = (value: string) => {
    this.setState({
      reasoningEffort:
        value === NoReasoningEffort
          ? NoReasoningEffort
          : (value as ReasoningEffort),
    })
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
      return 'Please enter a model identifier.'
    }
    if (this.props.otherModelIds.includes(id)) {
      return `Another model with the identifier '${id}' already exists.`
    }
    return null
  }
}

import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { ListBox } from '../lib/antd-ui/list-box'
import { Select } from '../lib/antd-ui/select'
import { Label } from '../lib/antd-ui/label'
import { Modal } from '../lib/antd-ui/modal'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button } from '../lib/antd-ui/button'
import { interceptFormClick } from '../dialog/form-actions'
import * as React from 'react'

import { CustomIntegrationForm } from '../preferences/custom-integration-form'
import {
  ICustomIntegration,
  TargetPathArgument,
} from '../../lib/custom-integration'
import { getAvailableEditors } from '../../lib/editors/lookup'

const CustomIntegrationValue = 'other'

interface IOpenWithExternalEditorProps {
  readonly onDismissed: () => void
  readonly onOpenWithEditor: (
    editor: string | null,
    customEditor: ICustomIntegration | null
  ) => Promise<void>
}

interface IOpenWithExternalEditorState {
  readonly availableEditors: ReadonlyArray<string>
  readonly selectedEditor: string | null
  readonly useCustomEditor: boolean
  readonly customEditor: ICustomIntegration
}

export class OpenWithExternalEditor extends React.Component<
  IOpenWithExternalEditorProps,
  IOpenWithExternalEditorState
> {
  public constructor(props: IOpenWithExternalEditorProps) {
    super(props)

    this.state = {
      availableEditors: [],
      selectedEditor: null,
      useCustomEditor: false,
      customEditor: { path: '', arguments: TargetPathArgument },
    }
  }

  public async componentDidMount() {
    const editors = await getAvailableEditors()
    const availableEditors = editors.map(e => e.editor)
    const selectedEditor =
      availableEditors.length > 0 ? availableEditors[0] : null

    this.setState({
      availableEditors,
      selectedEditor,
      useCustomEditor: availableEditors.length === 0,
    })
  }

  private onSelectedEditorChanged = (value: string) => {
    if (value === CustomIntegrationValue) {
      this.setState({ useCustomEditor: true, selectedEditor: null })
    } else {
      this.setState({ useCustomEditor: false, selectedEditor: value })
    }
  }

  private onCustomEditorPathChanged = (path: string, bundleID?: string) => {
    const customEditor: ICustomIntegration = {
      path,
      bundleID,
      arguments: this.state.customEditor.arguments ?? TargetPathArgument,
    }
    this.setState({ customEditor })
  }

  private onCustomEditorArgumentsChanged = (args: string) => {
    const customEditor: ICustomIntegration = {
      ...this.state.customEditor,
      arguments: args,
    }
    this.setState({ customEditor })
  }

  private onSubmit = async () => {
    const { useCustomEditor, selectedEditor, customEditor } = this.state

    if (useCustomEditor) {
      if (!customEditor.path) {
        return
      }
      await this.props.onOpenWithEditor(null, customEditor)
    } else {
      await this.props.onOpenWithEditor(selectedEditor, null)
    }
    this.props.onDismissed()
  }

  private renderEditorSelect() {
    const options = this.state.availableEditors

    return (
      <Select
        className="select-component"
        value={
          (this.state.useCustomEditor
            ? CustomIntegrationValue
            : (this.state.selectedEditor ?? undefined)) ?? null
        }
        onChange={key => {
          if (key !== null) {
            this.onSelectedEditorChanged(String(key))
          }
        }}
      >
        <Label>Select an editor</Label>
        <Select.Trigger>
          <Select.Value />
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>
            {options.map(n => (
              <ListBox.Item key={n} id={String(n)} textValue={String(n)}>
                {n}
                <ListBox.ItemIndicator />
              </ListBox.Item>
            ))}
            <ListBox.Item
              key={CustomIntegrationValue}
              id={String(CustomIntegrationValue)}
              textValue={String(
                __DARWIN__
                  ? 'Configure Custom Editor…'
                  : 'Configure custom editor…'
              )}
            >
              {__DARWIN__
                ? 'Configure Custom Editor…'
                : 'Configure custom editor…'}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          </ListBox>
        </Select.Popover>
      </Select>
    )
  }

  private renderCustomEditor() {
    if (!this.state.useCustomEditor) {
      return null
    }

    return (
      <div className="row-component custom-editor-settings">
        <CustomIntegrationForm
          id="custom-editor-open-with"
          path={this.state.customEditor.path ?? ''}
          arguments={this.state.customEditor.arguments}
          onPathChanged={this.onCustomEditorPathChanged}
          onArgumentsChanged={this.onCustomEditorArgumentsChanged}
        />
      </div>
    )
  }

  public render() {
    const title = __DARWIN__ ? 'Open With…' : 'Open with…'
    const disabled =
      (!this.state.useCustomEditor && this.state.selectedEditor === null) ||
      (this.state.useCustomEditor && !this.state.customEditor.path)

    return (
      <ModalHost
        id="open-with-external-editor"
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
                <Modal.Body className="dialog-content">
                  <div className="row-component external-editor-selection">
                    {this.renderEditorSelect()}
                  </div>
                  {this.renderCustomEditor()}
                </Modal.Body>
                <Modal.Footer className="dialog-footer">
                  <ButtonGroup className="button-group">
                    <Button
                      variant="secondary"
                      className="button-component"
                      type="reset"
                      render={interceptFormClick(this.props.onDismissed)}
                    >
                      取消
                    </Button>
                    <Button
                      variant="primary"
                      className="button-component"
                      type="submit"
                      isDisabled={disabled}
                    >
                      Open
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
}

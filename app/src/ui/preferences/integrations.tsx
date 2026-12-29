import { Link } from '../lib/antd-ui/link'
import { openExternalLink } from '../lib/open-external-link'
import { ListBox } from '../lib/antd-ui/list-box'
import { Select } from '../lib/antd-ui/select'
import { Label } from '../lib/antd-ui/label'
import { Modal } from '../lib/antd-ui/modal'
import { Fieldset } from '../lib/antd-ui/fieldset'
import * as React from 'react'

import { Shell, parse as parseShell } from '../../lib/shells'
import { getShellDisplayName } from '../../lib/shells/labels'
import { suggestedExternalEditor } from '../../lib/editors/shared'
import { CustomIntegrationForm } from './custom-integration-form'
import { ICustomIntegration } from '../../lib/custom-integration'

const CustomIntegrationValue = 'other'

interface IIntegrationsPreferencesProps {
  readonly availableEditors: ReadonlyArray<string>
  readonly selectedExternalEditor: string | null
  readonly availableShells: ReadonlyArray<Shell>
  readonly selectedShell: Shell
  readonly useCustomEditor: boolean
  readonly customEditor: ICustomIntegration
  readonly useCustomShell: boolean
  readonly customShell: ICustomIntegration
  readonly onSelectedEditorChanged: (editor: string) => void
  readonly onSelectedShellChanged: (shell: Shell) => void
  readonly onUseCustomEditorChanged: (useCustomEditor: boolean) => void
  readonly onCustomEditorChanged: (customEditor: ICustomIntegration) => void
  readonly onUseCustomShellChanged: (useCustomShell: boolean) => void
  readonly onCustomShellChanged: (customShell: ICustomIntegration) => void
}

interface IIntegrationsPreferencesState {
  readonly selectedExternalEditor: string | null
  readonly selectedShell: Shell
  readonly useCustomEditor: boolean
  readonly customEditor: ICustomIntegration
  readonly useCustomShell: boolean
  readonly customShell: ICustomIntegration
}

export class Integrations extends React.Component<
  IIntegrationsPreferencesProps,
  IIntegrationsPreferencesState
> {
  private customEditorFormRef = React.createRef<CustomIntegrationForm>()
  private customShellFormRef = React.createRef<CustomIntegrationForm>()

  public constructor(props: IIntegrationsPreferencesProps) {
    super(props)

    this.state = {
      selectedExternalEditor: this.props.selectedExternalEditor,
      selectedShell: this.props.selectedShell,
      useCustomEditor: this.props.useCustomEditor,
      customEditor: this.props.customEditor,
      useCustomShell: this.props.useCustomShell,
      customShell: this.props.customShell,
    }
  }

  public async componentWillReceiveProps(
    nextProps: IIntegrationsPreferencesProps
  ) {
    const editors = nextProps.availableEditors
    let selectedExternalEditor = nextProps.selectedExternalEditor
    if (editors.length) {
      const indexOf = selectedExternalEditor
        ? editors.indexOf(selectedExternalEditor)
        : -1
      if (indexOf === -1) {
        selectedExternalEditor = editors[0]
        nextProps.onSelectedEditorChanged(selectedExternalEditor)
      }
    }

    const shells = nextProps.availableShells
    let selectedShell = nextProps.selectedShell
    if (shells.length) {
      const indexOf = shells.indexOf(selectedShell)
      if (indexOf === -1) {
        selectedShell = shells[0]
        nextProps.onSelectedShellChanged(selectedShell)
      }
    }
    this.setState({
      selectedExternalEditor,
      selectedShell,
      useCustomEditor: nextProps.useCustomEditor,
      useCustomShell: nextProps.useCustomShell,
      customShell: nextProps.customShell,
      customEditor: nextProps.customEditor,
    })
  }

  public componentDidMount(): void {
    const {
      availableEditors,
      availableShells,
      useCustomEditor,
      useCustomShell,
    } = this.props

    // When there are no available editors or shells, the `Select` component
    // will have the custom editor or shell already selected, but we need
    // to handle that as initial value, otherwise the custom integration
    // form won't be rendered.

    if (availableEditors.length === 0 && !useCustomEditor) {
      this.setSelectedEditor(CustomIntegrationValue)
    }

    if (availableShells.length === 0 && !useCustomShell) {
      this.setSelectedShell(CustomIntegrationValue)
    }
  }

  public componentDidUpdate(
    prevProps: IIntegrationsPreferencesProps,
    prevState: IIntegrationsPreferencesState
  ): void {
    // When the user switches to the custom editor or shell, we want to focus the
    // path input field.
    if (!prevState.useCustomEditor && this.state.useCustomEditor) {
      this.customEditorFormRef.current?.focus()
    }

    if (!prevState.useCustomShell && this.state.useCustomShell) {
      this.customShellFormRef.current?.focus()
    }
  }

  private onSelectedEditorChanged = (value: string) => {
    if (!value) {
      return
    }

    this.setSelectedEditor(value)
  }

  private setSelectedEditor = (editor: string) => {
    if (editor === CustomIntegrationValue) {
      this.setState({ useCustomEditor: true })
      this.props.onUseCustomEditorChanged(true)
    } else {
      this.setState({
        useCustomEditor: false,
        selectedExternalEditor: editor,
      })
      this.props.onUseCustomEditorChanged(false)
      this.props.onSelectedEditorChanged(editor)
    }
  }

  private onSelectedShellChanged = (value: string) => {
    if (!value) {
      return
    }

    this.setSelectedShell(value)
  }

  private setSelectedShell = (shell: string) => {
    if (shell === CustomIntegrationValue) {
      this.setState({ useCustomShell: true })
      this.props.onUseCustomShellChanged(true)
    } else {
      const parsedValue = parseShell(shell)
      this.setState({
        useCustomShell: false,
        selectedShell: parsedValue,
      })
      this.props.onSelectedShellChanged(parsedValue)
      this.props.onUseCustomShellChanged(false)
    }
  }

  private renderExternalEditor() {
    const options = this.props.availableEditors
    const { selectedExternalEditor, useCustomEditor } = this.state

    return (
      <Select
        className="select-component"
        value={
          (useCustomEditor
            ? CustomIntegrationValue
            : (selectedExternalEditor ?? undefined)) ?? null
        }
        onChange={key => {
          if (key !== null) {
            this.onSelectedEditorChanged(String(key))
          }
        }}
      >
        <Label className="sr-only">外部编辑器</Label>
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
              textValue="配置自定义编辑器…"
            >
              配置自定义编辑器…
              <ListBox.ItemIndicator />
            </ListBox.Item>
          </ListBox>
        </Select.Popover>
      </Select>
    )
  }

  private renderNoExternalEditorHint() {
    const options = this.props.availableEditors
    if (options.length > 0) {
      return null
    }

    return (
      <div className="row-component preferences-editor-recommendation">
        <div className="no-options-found preferences-editor-not-found">
          <span>
            未检测到其他编辑器。
            <Link
              href={suggestedExternalEditor.url}
              className="link-button-component"
              onClick={openExternalLink}
            >
              安装 {suggestedExternalEditor.name}
            </Link>
          </span>
        </div>
      </div>
    )
  }

  private renderCustomExternalEditor() {
    return (
      <div className="row-component preferences-custom-editor">
        <CustomIntegrationForm
          id="custom-editor"
          ref={this.customEditorFormRef}
          path={this.state.customEditor.path ?? ''}
          arguments={this.state.customEditor.arguments}
          onPathChanged={this.onCustomEditorPathChanged}
          onArgumentsChanged={this.onCustomEditorArgumentsChanged}
        />
      </div>
    )
  }

  private onCustomEditorPathChanged = (path: string, bundleID?: string) => {
    const customEditor: ICustomIntegration = {
      path,
      bundleID,
      arguments: this.state.customEditor.arguments ?? '',
    }

    this.setState({ customEditor })
    this.props.onCustomEditorChanged(customEditor)
  }

  private onCustomEditorArgumentsChanged = (args: string) => {
    const customEditor: ICustomIntegration = {
      path: this.state.customEditor.path,
      bundleID: this.state.customEditor.bundleID,
      arguments: args,
    }

    this.setState({ customEditor })
    this.props.onCustomEditorChanged(customEditor)
  }

  private renderSelectedShell() {
    const options = this.props.availableShells
    const { selectedShell, useCustomShell } = this.state

    return (
      <Select
        className="select-component"
        value={
          (useCustomShell ? CustomIntegrationValue : selectedShell) ?? null
        }
        onChange={key => {
          if (key !== null) {
            this.onSelectedShellChanged(String(key))
          }
        }}
      >
        <Label className="sr-only">终端</Label>
        <Select.Trigger>
          <Select.Value />
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>
            {options.map(n => (
              <ListBox.Item
                key={n}
                id={String(n)}
                textValue={String(getShellDisplayName(n))}
              >
                {getShellDisplayName(n)}
                <ListBox.ItemIndicator />
              </ListBox.Item>
            ))}
            <ListBox.Item
              key={CustomIntegrationValue}
              id={String(CustomIntegrationValue)}
              textValue="配置自定义终端…"
            >
              配置自定义终端…
              <ListBox.ItemIndicator />
            </ListBox.Item>
          </ListBox>
        </Select.Popover>
      </Select>
    )
  }

  private renderCustomShell() {
    return (
      <div className="row-component preferences-custom-shell">
        <CustomIntegrationForm
          id="custom-shell"
          ref={this.customShellFormRef}
          path={this.state.customShell.path}
          arguments={this.state.customShell.arguments}
          onPathChanged={this.onCustomShellPathChanged}
          onArgumentsChanged={this.onCustomShellArgumentsChanged}
        />
      </div>
    )
  }

  private onCustomShellPathChanged = (path: string, bundleID?: string) => {
    const customShell: ICustomIntegration = {
      path,
      bundleID,
      arguments: this.state.customShell.arguments ?? '',
    }

    this.setState({ customShell })
    this.props.onCustomShellChanged(customShell)
  }

  private onCustomShellArgumentsChanged = (args: string) => {
    const customShell: ICustomIntegration = {
      path: this.state.customShell.path ?? '',
      bundleID: this.state.customShell.bundleID,
      arguments: args,
    }

    this.setState({ customShell })
    this.props.onCustomShellChanged(customShell)
  }

  public render() {
    return (
      <Modal.Body className="dialog-content">
        <Fieldset>
          <Fieldset.Legend>
            <h2>外部编辑器</h2>
          </Fieldset.Legend>
          <div className="row-component preferences-editor-picker">{this.renderExternalEditor()}</div>
          {this.state.useCustomEditor && this.renderCustomExternalEditor()}
          {this.renderNoExternalEditorHint()}
        </Fieldset>
        <Fieldset>
          <Fieldset.Legend>
            <h2>终端</h2>
          </Fieldset.Legend>
          <div className="row-component preferences-shell-picker">{this.renderSelectedShell()}</div>
          {this.state.useCustomShell && this.renderCustomShell()}
        </Fieldset>
      </Modal.Body>
    )
  }
}

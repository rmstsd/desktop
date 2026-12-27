import { Description } from '../lib/antd-ui/description'
import { Octicon } from '../octicons'
import { stop as errorIcon } from '../octicons/octicons.generated'
import { AriaLiveContainer } from '../accessibility/aria-live-container'

import { Label } from '../lib/antd-ui/label'
import { showEditMenu } from '../lib/edit-menu'
import { TextField } from '../lib/antd-ui/textfield'
import { Input } from '../lib/antd-ui/input'
import { controlAttributes } from '../lib/aria-types'
import { Button } from '../lib/antd-ui/button'
import * as React from 'react'

import { showOpenDialog } from '../main-process-proxy'

import {
  checkTargetPathArgument,
  validateCustomIntegrationPath,
  parseCustomIntegrationArguments,
  TargetPathArgument,
  WindowsExecutableExtensions,
} from '../../lib/custom-integration'

interface ICustomIntegrationFormProps {
  /** ID used to prefix the IDs of some child elements */
  readonly id: string
  readonly path: string
  readonly arguments: string
  readonly onPathChanged: (path: string, bundleID?: string) => void
  readonly onArgumentsChanged: (args: string) => void
}

interface ICustomIntegrationFormState {
  readonly path: string
  readonly arguments: string
  /** Whether or not the current path is valid */
  readonly isValidPath: boolean
  /** Whether or not to show a warning for an invalid path */
  readonly showNonValidPathWarning: boolean
  /** Whether or not the current arguments are valid */
  readonly isValidArgs: boolean
  /** Whether or not to show an error for invalid arguments */
  readonly showNonValidArgsError: boolean
  /**
   * Whether or not to show an error for missing target path placeholder among
   * the arguments.
   */
  readonly showNoRepoPathArgError: boolean
}

/** A form for configuring a custom integration, with a path and arguments. */
export class CustomIntegrationForm extends React.Component<
  ICustomIntegrationFormProps,
  ICustomIntegrationFormState
> {
  private pathInputRef = React.createRef<HTMLInputElement>()

  public constructor(props: ICustomIntegrationFormProps) {
    super(props)

    this.state = {
      path: props.path,
      arguments: props.arguments,
      isValidPath: false,
      showNonValidPathWarning: false,
      isValidArgs: false,
      showNonValidArgsError: false,
      showNoRepoPathArgError: false,
    }
  }

  /** Focuses the path text box. */
  public focus() {
    this.pathInputRef.current?.focus()
  }

  public render() {
    return (
      <div className="custom-integration-form-container">
        <div className="custom-integration-form-path-container">
          <TextField
            className="text-box-component"
            onChange={this.onPathChanged}
            value={this.state.path}
            {...controlAttributes({
              describedby: `${this.props.id}-custom-integration-path-error`,
            })}
          >
            <Label>程序路径</Label>
            <Input
              ref={this.pathInputRef}
              placeholder="可执行文件路径"
              spellCheck={false}
              onContextMenu={showEditMenu}
            />
          </TextField>
          <Button
            variant="secondary"
            className="button-component"
            onClick={this.onChoosePath}
          >
            选择
          </Button>
        </div>
        {this.renderPathErrors()}
        <TextField
          className="text-box-component"
          onChange={this.onParamsChanged}
          value={this.state.arguments}
          {...controlAttributes({
            describedby: `${this.props.id}-custom-integration-args-error`,
          })}
        >
          <Label>启动参数</Label>
          <Input
            placeholder="命令行参数"
            spellCheck={false}
            onContextMenu={showEditMenu}
          />
        </TextField>
        {this.renderArgsErrors()}
      </div>
    )
  }

  private renderPathErrors() {
    if (this.state.isValidPath || !this.state.showNonValidPathWarning) {
      return null
    }

    const errorDescription = '此路径未指向有效的可执行文件。'

    return (
      <div className="custom-integration-form-error">
        <>
          {' '}
          <Description
            id={`${this.props.id}-custom-integration-path-error`}
            className="input-description input-description-error"
          >
            <Octicon symbol={errorIcon} />
            <span className="input-description-content">
              {errorDescription}
            </span>
          </Description>
          <AriaLiveContainer
            message={errorDescription}
            trackedUserInput={this.state.path}
          />
        </>
      </div>
    )
  }

  private renderArgsErrors() {
    if (
      this.state.isValidArgs ||
      (!this.state.showNoRepoPathArgError && !this.state.showNonValidArgsError)
    ) {
      return null
    }

    const errorDescription = this.state.showNonValidArgsError
      ? '启动参数无效。'
      : `启动参数必须包含目标路径占位符 ${TargetPathArgument}。`

    return (
      <div className="custom-integration-form-error">
        <>
          {' '}
          <Description
            id={`${this.props.id}-custom-integration-args-error`}
            className="input-description input-description-error"
          >
            <Octicon symbol={errorIcon} />
            <span className="input-description-content">
              {errorDescription}
            </span>
          </Description>
          <AriaLiveContainer
            message={errorDescription}
            trackedUserInput={this.state.path}
          />
        </>
      </div>
    )
  }

  private onChoosePath = async () => {
    // On macOS we also want to allow selecting directories, since apps on macOS
    // are usually directories (e.g. apps on /Applications).
    // On Windows we restrict the picker to extensions that `spawn` can launch
    // directly so users don't pick a `.bat`/`.cmd` wrapper that would fail at
    // launch time.
    const path = await showOpenDialog({
      title: __DARWIN__ ? '选择应用或可执行文件' : '选择可执行文件',
      properties: __DARWIN__ ? ['openFile', 'openDirectory'] : ['openFile'],
      filters: __WIN32__
        ? [
            {
              name: '可执行文件',
              extensions: [...WindowsExecutableExtensions],
            },
          ]
        : undefined,
    })

    if (path === null) {
      return
    }

    this.updatePath(path)
  }

  private async updatePath(path: string) {
    this.setState({ path, isValidPath: false })

    const result = await validateCustomIntegrationPath(path)

    this.setState({
      isValidPath: result.isValid,
      showNonValidPathWarning: !result.isValid,
    })

    if (result.isValid) {
      this.props.onPathChanged(path, result.bundleID)
    }
  }

  private onPathChanged = (path: string) => {
    this.updatePath(path)
  }

  private updateArguments(args: string) {
    try {
      const argv = parseCustomIntegrationArguments(args)

      if (!checkTargetPathArgument(argv)) {
        this.setState({
          arguments: args,
          isValidArgs: false,
          showNonValidArgsError: false,
          showNoRepoPathArgError: true,
        })
        return
      }

      this.setState({
        arguments: args,
        isValidArgs: true,
        showNonValidArgsError: false,
        showNoRepoPathArgError: false,
      })

      this.props.onArgumentsChanged(args)
    } catch (e) {
      log.error('Failed to parse custom integration arguments:', e)

      this.setState({
        arguments: args,
        isValidArgs: false,
        showNonValidArgsError: true,
        showNoRepoPathArgError: false,
      })
    }
  }

  private onParamsChanged = (params: string) => {
    this.updateArguments(params)
  }
}

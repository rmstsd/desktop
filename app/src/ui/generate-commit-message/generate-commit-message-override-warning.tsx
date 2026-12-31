import { Button, Checkbox, Flex, Form, Typography } from 'antd'
import { dialogStyles } from '../lib/antd-theme'
import { ModalHost } from '../window/modal-host'

import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { openExternalLink } from '../lib/open-external-link'

import { cancelOnSubmit, confirmAction } from '../dialog/form-actions'
import * as React from 'react'
import { Repository } from '../../models/repository'
import { WorkingDirectoryFileChange } from '../../models/status'

import { Dispatcher } from '../dispatcher'

interface IGenerateCommitMessageOverrideWarningProps {
  readonly dispatcher: Dispatcher
  readonly repository: Repository
  readonly filesSelected: ReadonlyArray<WorkingDirectoryFileChange>
  readonly showCopilotInstructionsTip: boolean

  /**
   * Callback to use when the dialog gets closed.
   */
  readonly onDismissed: () => void
}

interface IGenerateCommitMessageOverrideWarningState {
  readonly confirmCommitMessageOverride: boolean
}

export class GenerateCommitMessageOverrideWarning extends React.Component<
  IGenerateCommitMessageOverrideWarningProps,
  IGenerateCommitMessageOverrideWarningState
> {
  public constructor(props: IGenerateCommitMessageOverrideWarningProps) {
    super(props)

    this.state = {
      confirmCommitMessageOverride: true,
    }
  }

  public render() {
    const ariaDescribedBy = this.props.showCopilotInstructionsTip
      ? 'generate-commit-message-override-warning-body generate-commit-message-override-warning-tip'
      : 'generate-commit-message-override-warning-body'

    return (
      <ModalHost
        id="generate-commit-message-override-warning"
        onDismissed={this.props.onDismissed}
        onSubmit={this.onOverride}
        role="alertdialog"
        ariaDescribedBy={ariaDescribedBy}
        className="warning"
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Flex className="dialog-header" style={dialogStyles.header}>
              <Typography.Title
                id={headingId}
                level={4}
                style={dialogStyles.heading}
              >
                覆盖提交信息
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
              <Flex
                className="dialog-content"
                vertical
                style={dialogStyles.body}
              >
                <div
                  id="generate-commit-message-override-warning-body"
                  className="row-component commit-message-overwrite-notice"
                >
                  生成的提交信息将覆盖你已输入的内容。
                </div>
                {this.props.showCopilotInstructionsTip ? (
                  <div className="row-component commit-message-overwrite-tip">
                    <p id="generate-commit-message-override-warning-tip">
                      你可以使用{' '}
                      <Typography.Link
                        href="https://gh.io/desktop-copilot-custom-instructions"
                        onClick={openExternalLink}
                      >
                        Copilot 自定义指令
                      </Typography.Link>{' '}
                      来调整提交信息的生成方式。
                    </p>
                  </div>
                ) : null}
                <div className="row-component commit-message-overwrite-preference">
                  <Checkbox
                    className="checkbox-component"
                    checked={!this.state.confirmCommitMessageOverride}
                    onChange={event =>
                      this.onConfirmCommitMessageOverrideChanged(
                        event.target.checked
                      )
                    }
                  >
                    不再显示此提示
                  </Checkbox>
                </div>
              </Flex>
              <Flex
                className="dialog-footer button-group destructive"
                style={dialogStyles.footer}
              >
                <Button htmlType="submit" onClickCapture={cancelOnSubmit}>
                  取消
                </Button>
                <Button type="primary" onClick={confirmAction}>
                  覆盖
                </Button>
              </Flex>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private onConfirmCommitMessageOverrideChanged = (checked: boolean) => {
    const value = !checked
    this.setState({ confirmCommitMessageOverride: value })
  }

  private onOverride = async () => {
    if (!this.state.confirmCommitMessageOverride) {
      await this.props.dispatcher.setConfirmCommitMessageOverrideSetting(false)
    }

    this.props.dispatcher.generateCommitMessage(
      this.props.repository,
      this.props.filesSelected
    )
    this.props.onDismissed()
  }
}

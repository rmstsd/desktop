import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { Link } from '../lib/antd-ui/link'
import { openExternalLink } from '../lib/open-external-link'
import { Checkbox } from '../lib/antd-ui/checkbox'
import { Label } from '../lib/antd-ui/label'
import { Modal } from '../lib/antd-ui/modal'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button } from '../lib/antd-ui/button'
import {
  cancelOnSubmit,
  interceptFormClick,
  confirmAction,
} from '../dialog/form-actions'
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
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                覆盖提交信息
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
                        <Link
                          href="https://gh.io/desktop-copilot-custom-instructions"
                          className="link-button-component"
                          onClick={openExternalLink}
                        >
                          Copilot 自定义指令
                        </Link>{' '}
                        来调整提交信息的生成方式。
                      </p>
                    </div>
                  ) : null}
                  <div className="row-component commit-message-overwrite-preference">
                    <Checkbox
                      className="checkbox-component"
                      isSelected={!this.state.confirmCommitMessageOverride}
                      onChange={this.onConfirmCommitMessageOverrideChanged}
                      onDoubleClick={event => event.stopPropagation()}
                    >
                      <Checkbox.Content>
                        <Checkbox.Control>
                          <Checkbox.Indicator />
                        </Checkbox.Control>
                        <Label>不再显示此提示</Label>
                      </Checkbox.Content>
                    </Checkbox>
                  </div>
                </Modal.Body>
                <Modal.Footer className="dialog-footer">
                  <ButtonGroup className="button-group destructive">
                    <Button
                      variant="secondary"
                      className="button-component"
                      type="submit"
                      render={interceptFormClick(cancelOnSubmit)}
                    >
                      取消
                    </Button>
                    <Button
                      variant="primary"
                      className="button-component"
                      type="button"
                      onClick={confirmAction}
                    >
                      覆盖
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

import { Button } from 'antd'
import { ModalHost } from './window/modal-host'
import { Form } from './lib/antd-ui/form'
import { Fieldset } from './lib/antd-ui/fieldset'
import { Octicon } from './octicons'
import { x as closeIcon } from './octicons/octicons.generated'

import { Checkbox } from './lib/antd-ui/checkbox'
import { Label } from './lib/antd-ui/label'
import { Modal } from './lib/antd-ui/modal'
import { Tooltip } from './lib/antd-ui/tooltip'
import * as React from 'react'

import { Dispatcher } from './dispatcher'

interface IMoveToApplicationsFolderProps {
  readonly dispatcher: Dispatcher

  /**
   * Callback to use when the dialog gets closed.
   */
  readonly onDismissed: () => void
}

interface IMoveToApplicationsFolderState {
  readonly askToMoveToApplicationsFolder: boolean
}

export class MoveToApplicationsFolder extends React.Component<
  IMoveToApplicationsFolderProps,
  IMoveToApplicationsFolderState
> {
  public constructor(props: IMoveToApplicationsFolderProps) {
    super(props)
    this.state = {
      askToMoveToApplicationsFolder: true,
    }
  }

  public render() {
    return (
      <ModalHost
        id="move-to-applications-folder"
        onDismissed={this.props.onDismissed}
        onSubmit={this.onSubmit}
        backdropDismissable={false}
        className="warning"
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                要将 GitHub Desktop 移至“应用程序”文件夹吗？
              </Modal.Heading>
              <Button
                type="text"
                size="small"
                className="close"
                onClick={dismiss}
              >
                <span className="sr-only">关闭</span>
                <Octicon symbol={closeIcon} />
              </Button>
            </Modal.Header>
            <Form onSubmit={submit} onReset={dismiss}>
              <Fieldset>
                <Modal.Body className="dialog-content">
                  <p>
                    GitHub Desktop 当前从“应用程序”文件夹以外的位置运行，可能会导致登录失败等问题。
                  </p>
                  <p>
                    移至“应用程序”文件夹后，GitHub Desktop 将自动重新启动。
                  </p>
                  <div className="move-to-applications-preference">
                    <Checkbox
                      className="checkbox-component"
                      isSelected={!this.state.askToMoveToApplicationsFolder}
                      onChange={this.onAskToMoveToApplicationsFolderChanged}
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
                {this.renderFooter()}
              </Fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private renderFooter() {
    return (
      <Modal.Footer className="dialog-footer">
        <Button onClick={this.onNotNow}>暂不移动</Button>
        <Tooltip delay={400}>
          <Button type="primary" htmlType="submit">移动并重启</Button>
          <Tooltip.Content>
            将 GitHub Desktop 移至“应用程序”文件夹并重新启动应用。
          </Tooltip.Content>
        </Tooltip>
      </Modal.Footer>
    )
  }

  private onAskToMoveToApplicationsFolderChanged = (checked: boolean) => {
    const value = !checked

    this.setState({ askToMoveToApplicationsFolder: value })
  }

  private onNotNow = () => {
    this.props.onDismissed()
    this.props.dispatcher.setAskToMoveToApplicationsFolderSetting(
      this.state.askToMoveToApplicationsFolder
    )
  }

  private onSubmit = async () => {
    this.props.onDismissed()

    try {
      await this.props.dispatcher.moveToApplicationsFolder()
    } catch (error) {
      this.props.dispatcher.postError(error)
    }
  }
}

import { ModalHost } from './window/modal-host'
import { Form } from './lib/antd-ui/form'
import { Fieldset } from './lib/antd-ui/fieldset'
import { Octicon } from './octicons'
import { x as closeIcon } from './octicons/octicons.generated'

import { Checkbox } from './lib/antd-ui/checkbox'
import { Label } from './lib/antd-ui/label'
import { Modal } from './lib/antd-ui/modal'
import { ButtonGroup } from './lib/antd-ui/button-group'
import { Button } from './lib/antd-ui/button'
import { interceptFormClick } from './dialog/form-actions'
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
                Move GitHub Desktop to the Applications folder?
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
                  <p>
                    We've detected that you're not running GitHub Desktop from
                    the Applications folder of your machine. This could cause
                    problems with the app, including impacting your ability to
                    sign in.
                  </p>
                  <p>
                    Do you want to move GitHub Desktop to the Applications
                    folder now? This will also restart the app.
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
                        <Label>Do not show this message again</Label>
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
        <ButtonGroup className="button-group">
          <Button
            variant="secondary"
            className="button-component"
            type="reset"
            render={interceptFormClick(this.onNotNow)}
          >
            Not Now
          </Button>
          <Tooltip delay={400}>
            <Button
              variant="primary"
              className="button-component"
              type="submit"
            >
              Move and Restart
            </Button>
            <Tooltip.Content>
              This will move GitHub Desktop to the Applications folder in your
              machine and restart the app.
            </Tooltip.Content>
          </Tooltip>
        </ButtonGroup>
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

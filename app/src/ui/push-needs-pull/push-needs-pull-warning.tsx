import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'
import { Spinner } from '../lib/antd-ui/spinner'

import { Modal } from '../lib/antd-ui/modal'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button } from '../lib/antd-ui/button'
import * as React from 'react'
import { Dispatcher } from '../dispatcher'

import { FetchType } from '../../models/fetch'
import { Repository } from '../../models/repository'

interface IPushNeedsPullWarningProps {
  readonly dispatcher: Dispatcher
  readonly repository: Repository
  readonly onDismissed: () => void
}

interface IPushNeedsPullWarningState {
  readonly isLoading: boolean
}

export class PushNeedsPullWarning extends React.Component<
  IPushNeedsPullWarningProps,
  IPushNeedsPullWarningState
> {
  public constructor(props: IPushNeedsPullWarningProps) {
    super(props)

    this.state = {
      isLoading: false,
    }
  }

  public render() {
    return (
      <ModalHost
        onDismissed={this.props.onDismissed}
        onSubmit={this.onFetch}
        dismissDisabled={this.state.isLoading}
        className="warning"
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                远程分支有新提交
              </Modal.Heading>
              {this.state.isLoading && <Spinner className="icon" size="sm" />}
              {!this.state.isLoading && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="close"
                  onPress={dismiss}
                >
                  <span className="sr-only">关闭</span>
                  <Octicon symbol={closeIcon} />
                </Button>
              )}
            </Modal.Header>
            <Form onSubmit={submit} onReset={dismiss}>
              <Fieldset
                render={props => (
                  <fieldset {...props} disabled={this.state.isLoading} />
                )}
              >
                <Modal.Body className="dialog-content">
                  <p>
                    远程分支包含本地分支尚未同步的提交，暂时无法推送。请先获取这些提交并将其整合到本地分支，然后再推送。
                  </p>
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
                      isDisabled={this.state.isLoading}
                    >
                      获取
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

  private onFetch = async () => {
    this.setState({ isLoading: true })
    await this.props.dispatcher.fetch(
      this.props.repository,
      FetchType.UserInitiatedTask
    )
    this.setState({ isLoading: false })
    this.props.onDismissed()
  }
}

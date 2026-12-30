import { Button, Form } from 'antd'
import { ModalHost } from '../window/modal-host'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { Modal } from '../lib/antd-ui/modal'
import * as React from 'react'

import { TerminalOutputListener } from '../../lib/git'
import { Terminal } from '../terminal'

interface ICommitProgressProps {
  readonly subscribeToCommitOutput: TerminalOutputListener
  readonly onDismissed: () => void
}

export class CommitProgress extends React.Component<ICommitProgressProps> {
  private unsubscribe?: () => void | null
  private terminalRef = React.createRef<Terminal>()

  private onDismissed = () => {
    this.unsubscribe?.()
    this.unsubscribe = undefined
    this.props.onDismissed()
  }

  public componentDidMount() {
    const { unsubscribe } = this.props.subscribeToCommitOutput(chunk =>
      this.terminalRef.current?.write(chunk)
    )

    this.unsubscribe = unsubscribe
  }

  public componentWillUnmount() {
    this.unsubscribe?.()
    this.unsubscribe = undefined
  }

  public render() {
    return (
      <ModalHost
        id="commit-progress-dialog"
        onDismissed={this.onDismissed}
        onSubmit={this.onDismissed}
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                正在提交更改
              </Modal.Heading>
              <Button
                type="text"
                size="small"
                className="close"
                title="关闭"
                icon={<Octicon symbol={closeIcon} />}
                onClick={dismiss}
              />
            </Modal.Header>
            <Form layout="vertical" onFinish={() => submit()}>
              <Modal.Body className="dialog-content">
                <Terminal
                  ref={this.terminalRef}
                  hideCursor
                  cols={80}
                  rows={20}
                />
              </Modal.Body>

              <Modal.Footer className="dialog-footer">
                <Button type="primary" htmlType="submit">
                  关闭
                </Button>
              </Modal.Footer>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }
}

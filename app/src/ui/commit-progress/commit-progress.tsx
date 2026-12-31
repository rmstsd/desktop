import { Button, Flex, Form, Typography } from 'antd'
import { dialogStyles } from '../lib/antd-theme'
import { ModalHost } from '../window/modal-host'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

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
            <Flex className="dialog-header" style={dialogStyles.header}>
              <Typography.Title
                id={headingId}
                level={4}
                style={dialogStyles.heading}
              >
                正在提交更改
              </Typography.Title>
              <Button
                type="text"
                size="small"
                className="close"
                title="关闭"
                icon={<Octicon symbol={closeIcon} />}
                onClick={dismiss}
              />
            </Flex>
            <Form layout="vertical" onFinish={() => submit()}>
              <Flex
                className="dialog-content"
                vertical
                style={dialogStyles.body}
              >
                <Terminal
                  ref={this.terminalRef}
                  hideCursor
                  cols={80}
                  rows={20}
                />
              </Flex>

              <Flex className="dialog-footer" style={dialogStyles.footer}>
                <Button type="primary" htmlType="submit">
                  关闭
                </Button>
              </Flex>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }
}

import { Button, Flex, Form, Typography } from 'antd'
import { dialogStyles } from '../lib/antd-theme'
import { DialogPreferredFocusClassName, ModalHost } from '../window/modal-host'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import * as React from 'react'

import { Terminal } from '../terminal'
import { TerminalOutput } from '../../lib/git'

interface IHookFailedProps {
  readonly hookName: string
  readonly terminalOutput: TerminalOutput
  readonly resolve: (value: 'abort' | 'ignore') => void
  readonly onDismissed: () => void
}

export class HookFailed extends React.Component<IHookFailedProps> {
  private onDismissed = () => {
    this.props.resolve('abort')
    this.props.onDismissed()
  }

  private onIgnore = () => {
    this.props.resolve('ignore')
    this.props.onDismissed()
  }

  public render() {
    return (
      <ModalHost
        id="hook-failed-dialog"
        onDismissed={this.onDismissed}
        onSubmit={this.onIgnore}
        role="alertdialog"
        ariaDescribedBy="hook-failure-message"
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
                {this.props.hookName} 钩子执行失败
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
            <Form layout="vertical">
              <Flex
                className="dialog-content"
                vertical
                style={dialogStyles.body}
              >
                <p id="hook-failure-message">
                  要中止当前操作，还是忽略钩子错误并继续？
                </p>
                <Terminal
                  terminalOutput={this.props.terminalOutput}
                  rows={15}
                  cols={80}
                />
              </Flex>

              <Flex className="dialog-footer" style={dialogStyles.footer}>
                <Button
                  className={DialogPreferredFocusClassName}
                  onClick={dismiss}
                >
                  中止操作
                </Button>
                <Button type="primary" onClick={() => submit()}>
                  忽略并继续
                </Button>
              </Flex>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }
}

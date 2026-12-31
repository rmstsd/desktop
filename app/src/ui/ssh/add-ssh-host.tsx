import { Button, Flex, Form, Typography } from 'antd'
import { dialogStyles } from '../lib/antd-theme'
import { ModalHost } from '../window/modal-host'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import * as React from 'react'

interface IAddSSHHostProps {
  readonly host: string
  readonly ip: string
  readonly keyType: string
  readonly fingerprint: string
  readonly onSubmit: (addHost: boolean) => void
  readonly onDismissed: () => void
}

/**
 * Dialog prompts the user to add a new SSH host as known.
 */
export class AddSSHHost extends React.Component<IAddSSHHostProps> {
  public render() {
    return (
      <ModalHost
        id="add-ssh-host"
        onDismissed={this.onCancel}
        onSubmit={this.onSubmit}
        backdropDismissable={false}
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Flex className="dialog-header" style={dialogStyles.header}>
              <Typography.Title
                id={headingId}
                level={4}
                style={dialogStyles.heading}
              >
                验证 SSH 主机身份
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
                <p>
                  无法验证主机“{this.props.host}”（{this.props.ip}）的身份。
                </p>
                <p>
                  {this.props.keyType} 密钥指纹为 {this.props.fingerprint}。
                </p>
                <p>确定要继续连接吗？</p>
              </Flex>
              <Flex className="dialog-footer" style={dialogStyles.footer}>
                <Button onClick={dismiss}>取消</Button>
                <Button type="primary" htmlType="submit">
                  继续连接
                </Button>
              </Flex>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private submit(addHost: boolean) {
    const { onSubmit, onDismissed } = this.props

    onSubmit(addHost)
    onDismissed()
  }

  private onSubmit = () => {
    this.submit(true)
  }

  private onCancel = () => {
    this.submit(false)
  }
}

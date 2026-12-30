import { Button, Form } from 'antd'
import { ModalHost } from '../window/modal-host'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { Modal } from '../lib/antd-ui/modal'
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
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                验证 SSH 主机身份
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
                <p>
                  无法验证主机“{this.props.host}”（{this.props.ip}）的身份。
                </p>
                <p>
                  {this.props.keyType} 密钥指纹为 {this.props.fingerprint}。
                </p>
                <p>确定要继续连接吗？</p>
              </Modal.Body>
              <Modal.Footer className="dialog-footer">
                <Button onClick={dismiss}>取消</Button>
                <Button type="primary" htmlType="submit">
                  继续连接
                </Button>
              </Modal.Footer>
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

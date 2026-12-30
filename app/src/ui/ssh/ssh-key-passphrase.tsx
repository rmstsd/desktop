import { Button, Checkbox, Form, Input } from 'antd'
import { ModalHost } from '../window/modal-host'
import { showEditMenu } from '../lib/edit-menu'
import { x as closeIcon, eye, eyeClosed } from '../octicons/octicons.generated'
import { Octicon } from '../octicons'
import { Modal } from '../lib/antd-ui/modal'
import * as React from 'react'

interface ISSHKeyPassphraseProps {
  readonly keyPath: string
  readonly onSubmit: (
    passphrase: string | undefined,
    storePassphrase: boolean
  ) => void
  readonly onDismissed: () => void
}

interface ISSHKeyPassphraseState {
  readonly passphrase: string
  readonly rememberPassphrase: boolean
}

/**
 * Dialog prompts the user the passphrase of an SSH key.
 */
export class SSHKeyPassphrase extends React.Component<
  ISSHKeyPassphraseProps,
  ISSHKeyPassphraseState
> {
  public constructor(props: ISSHKeyPassphraseProps) {
    super(props)
    this.state = { passphrase: '', rememberPassphrase: false }
  }

  public render() {
    return (
      <ModalHost
        id="ssh-key-passphrase"
        onDismissed={this.onCancel}
        onSubmit={this.onSubmit}
        backdropDismissable={false}
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                SSH 密钥口令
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
                <Form.Item
                  label={`请输入密钥“${this.props.keyPath}”的口令`}
                  htmlFor="ssh-key-passphrase-field"
                  style={{ marginBottom: 0 }}
                >
                  <Input.Password
                    id="ssh-key-passphrase-field"
                    spellCheck={false}
                    onContextMenu={showEditMenu}
                    value={this.state.passphrase}
                    onChange={event => this.onValueChanged(event.target.value)}
                    iconRender={visible => (
                      <span title={visible ? '隐藏口令' : '显示口令'}>
                        <Octicon symbol={visible ? eye : eyeClosed} />
                      </span>
                    )}
                  />
                </Form.Item>
                <div onDoubleClick={event => event.stopPropagation()}>
                  <Checkbox
                    checked={this.state.rememberPassphrase}
                    onChange={event =>
                      this.onRememberPassphraseChanged(event.target.checked)
                    }
                  >
                    记住口令
                  </Checkbox>
                </div>
              </Modal.Body>
              <Modal.Footer className="dialog-footer">
                <Button onClick={dismiss}>取消</Button>
                <Button
                  type="primary"
                  htmlType="submit"
                  disabled={this.state.passphrase.length === 0}
                >
                  确定
                </Button>
              </Modal.Footer>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private onRememberPassphraseChanged = (checked: boolean) => {
    this.setState({ rememberPassphrase: checked })
  }

  private onValueChanged = (value: string) => {
    this.setState({ passphrase: value })
  }

  private submit(passphrase: string | undefined, storePassphrase: boolean) {
    const { onSubmit, onDismissed } = this.props

    onSubmit(passphrase, storePassphrase)
    onDismissed()
  }

  private onSubmit = () => {
    this.submit(this.state.passphrase, this.state.rememberPassphrase)
  }

  private onCancel = () => {
    this.submit(undefined, false)
  }
}

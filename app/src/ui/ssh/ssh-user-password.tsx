import { Button, Checkbox, Flex, Form, Input, Typography } from 'antd'
import { dialogStyles } from '../lib/antd-theme'
import { ModalHost } from '../window/modal-host'
import { showEditMenu } from '../lib/edit-menu'
import { x as closeIcon, eye, eyeClosed } from '../octicons/octicons.generated'
import { Octicon } from '../octicons'

import * as React from 'react'

interface ISSHUserPasswordProps {
  readonly username: string
  readonly onSubmit: (
    password: string | undefined,
    storePassword: boolean
  ) => void
  readonly onDismissed: () => void
}

interface ISSHUserPasswordState {
  readonly password: string
  readonly rememberPassword: boolean
}

/**
 * Dialog prompts the user the password of an SSH user.
 */
export class SSHUserPassword extends React.Component<
  ISSHUserPasswordProps,
  ISSHUserPasswordState
> {
  public constructor(props: ISSHUserPasswordProps) {
    super(props)
    this.state = { password: '', rememberPassword: false }
  }

  public render() {
    return (
      <ModalHost
        id="ssh-user-password"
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
                SSH 用户密码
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
                <Form.Item
                  label={`请输入用户“${this.props.username}”的密码`}
                  htmlFor="ssh-password-field"
                  style={{ marginBottom: 0 }}
                >
                  <Input.Password
                    id="ssh-password-field"
                    spellCheck={false}
                    onContextMenu={showEditMenu}
                    value={this.state.password}
                    onChange={event => this.onValueChanged(event.target.value)}
                    iconRender={visible => (
                      <span title={visible ? '隐藏密码' : '显示密码'}>
                        <Octicon symbol={visible ? eye : eyeClosed} />
                      </span>
                    )}
                  />
                </Form.Item>
                <div onDoubleClick={event => event.stopPropagation()}>
                  <Checkbox
                    checked={this.state.rememberPassword}
                    onChange={event =>
                      this.onRememberPasswordChanged(event.target.checked)
                    }
                  >
                    记住密码
                  </Checkbox>
                </div>
              </Flex>
              <Flex className="dialog-footer" style={dialogStyles.footer}>
                <Button onClick={dismiss}>取消</Button>
                <Button
                  type="primary"
                  htmlType="submit"
                  disabled={this.state.password.length === 0}
                >
                  确定
                </Button>
              </Flex>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private onRememberPasswordChanged = (checked: boolean) => {
    this.setState({ rememberPassword: checked })
  }

  private onValueChanged = (value: string) => {
    this.setState({ password: value })
  }

  private submit(password: string | undefined, storePassword: boolean) {
    const { onSubmit, onDismissed } = this.props

    onSubmit(password, storePassword)
    onDismissed()
  }

  private onSubmit = () => {
    this.submit(this.state.password, this.state.rememberPassword)
  }

  private onCancel = () => {
    this.submit(undefined, false)
  }
}

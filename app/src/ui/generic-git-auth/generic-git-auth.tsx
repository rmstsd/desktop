import { Button, Flex, Form, Input, Typography } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import { ModalHost } from '../window/modal-host'
import { Octicon } from '../octicons'
import { x as closeIcon, eye, eyeClosed } from '../octicons/octicons.generated'
import { showEditMenu } from '../lib/edit-menu'
import { openExternalLink } from '../lib/open-external-link'
import * as React from 'react'

interface IGenericGitAuthenticationProps {
  /** The remote url with which the user tried to authenticate. */
  readonly remoteUrl: string

  /** The function to call when the user saves their credentials. */
  readonly onSave: (username: string, password: string) => void

  /** The function to call when the user dismisses the dialog. */
  readonly onDismiss: () => void

  /**
   * In case the username is predetermined. Setting this will prevent
   * the popup from allowing the user to change the username.
   */
  readonly username?: string
}

interface IGenericGitAuthenticationState {
  readonly showPassword?: boolean
  readonly username: string
  readonly password: string
}

/** Shown to enter the credentials to authenticate to a generic git server. */
export class GenericGitAuthentication extends React.Component<
  IGenericGitAuthenticationProps,
  IGenericGitAuthenticationState
> {
  public constructor(props: IGenericGitAuthenticationProps) {
    super(props)

    this.state = { username: this.props.username ?? '', password: '' }
  }

  public render() {
    const disabled = !this.state.password.length || !this.state.username.length
    return (
      <ModalHost
        id="generic-git-auth"
        onDismissed={this.props.onDismiss}
        onSubmit={this.save}
        role="alertdialog"
        ariaDescribedBy="generic-git-auth-error"
      >
        {({ headingId, dismiss }) => (
          <>
            <Flex
              className="dialog-header"
              align="center"
              gap={token.marginXS}
              style={{
                padding: `${token.paddingSM}px ${token.paddingLG}px`,
                height: 'auto',
              }}
            >
              <Typography.Title
                id={headingId}
                level={5}
                style={{ margin: 0, flex: 1 }}
              >
                身份验证失败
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
            <Form layout="vertical" onFinish={this.save} onReset={dismiss}>
              <Flex
                className="dialog-content"
                vertical={true}
                gap={token.marginSM}
                style={{
                  padding: token.paddingLG,
                  paddingTop: token.paddingXS,
                  overflow: 'auto',
                }}
              >
                <Typography.Paragraph
                  id="generic-git-auth-error"
                  style={{ margin: 0 }}
                >
                  无法通过{' '}
                  <Typography.Text code={true}>
                    {this.props.remoteUrl}
                  </Typography.Text>{' '}
                  的身份验证。
                  {this.props.username ? (
                    <>
                      请填写用户{' '}
                      <Typography.Text code={true}>
                        {this.props.username}
                      </Typography.Text>{' '}
                      的密码，然后重试。
                    </>
                  ) : (
                    '请填写用户名和密码，然后重试。'
                  )}
                </Typography.Paragraph>
                {this.props.username === undefined && (
                  <Form.Item
                    className="git-auth-username-field"
                    label="用户名"
                    htmlFor="generic-git-auth-username"
                    style={{ marginBottom: 0 }}
                  >
                    <Input
                      id="generic-git-auth-username"
                      autoFocus={true}
                      value={this.state.username}
                      onChange={event =>
                        this.onUsernameChange(event.currentTarget.value)
                      }
                      spellCheck={false}
                      onContextMenu={showEditMenu}
                      autoComplete="username"
                    />
                  </Form.Item>
                )}
                <Form.Item
                  className="git-auth-password-field"
                  label="密码或个人访问令牌"
                  htmlFor="generic-git-auth-password"
                  style={{ marginBottom: 0 }}
                >
                  <Input.Password
                    id="generic-git-auth-password"
                    value={this.state.password}
                    onChange={event =>
                      this.onPasswordChange(event.currentTarget.value)
                    }
                    onContextMenu={showEditMenu}
                    autoComplete="current-password"
                    visibilityToggle={{
                      visible: this.state.showPassword === true,
                      onVisibleChange: showPassword =>
                        this.setState({ showPassword }),
                    }}
                    iconRender={visible => (
                      <span title={visible ? '隐藏密码' : '显示密码'}>
                        <Octicon symbol={visible ? eye : eyeClosed} />
                      </span>
                    )}
                  />
                </Form.Item>
                <Typography.Paragraph type="secondary" style={{ margin: 0 }}>
                  某些仓库托管服务要求使用个人访问令牌（PAT）作为密码。创建方式请参阅
                  <Typography.Link
                    href="https://github.com/desktop/desktop/tree/development/docs/integrations"
                    onClick={openExternalLink}
                  >
                    集成文档
                  </Typography.Link>
                  。
                </Typography.Paragraph>
              </Flex>
              <Flex
                className="dialog-footer"
                justify="end"
                gap={token.marginXS}
                style={{
                  padding: `${token.paddingSM}px ${token.paddingLG}px`,
                  background: token.colorBgLayout,
                  borderTop: `${token.lineWidth}px solid ${token.colorBorderSecondary}`,
                }}
              >
                <Button htmlType="reset">取消</Button>
                <Button type="primary" htmlType="submit" disabled={disabled}>
                  确定
                </Button>
              </Flex>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private onUsernameChange = (value: string) => {
    this.setState({ username: value })
  }

  private onPasswordChange = (value: string) => {
    this.setState({ password: value })
  }

  private save = () => {
    this.props.onSave(
      this.props.username ?? this.state.username,
      this.state.password
    )
    this.props.onDismiss()
  }
}

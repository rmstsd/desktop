import { Chip } from '../lib/antd-ui/chip'
import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { x as closeIcon } from '../octicons/octicons.generated'

import { Label } from '../lib/antd-ui/label'
import { showEditMenu } from '../lib/edit-menu'
import { TextField } from '../lib/antd-ui/textfield'
import { Input } from '../lib/antd-ui/input'
import { controlAttributes } from '../lib/aria-types'
import { Tooltip } from '../lib/antd-ui/tooltip'
import { ToggleButton } from '../lib/antd-ui/toggle-button'
import { eye, eyeClosed } from '../octicons/octicons.generated'
import { Octicon } from '../octicons'
import { Link } from '../lib/antd-ui/link'
import { openExternalLink } from '../lib/open-external-link'
import { Modal } from '../lib/antd-ui/modal'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button } from '../lib/antd-ui/button'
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
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                {__DARWIN__ ? `Authentication Failed` : `Authentication failed`}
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
                  <p id="generic-git-auth-error">
                    We were unable to authenticate with{' '}
                    <Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>{this.props.remoteUrl}</Chip>. Please enter{' '}
                    {this.props.username ? (
                      <>
                        the password for the user{' '}
                        <Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>{this.props.username}</Chip>
                      </>
                    ) : (
                      'your username and password'
                    )}{' '}
                    to try again.
                  </p>

                  {this.props.username === undefined && (
                    <div className="row-component">
                      <TextField
                        className="text-box-component"
                        onChange={this.onUsernameChange}
                        autoFocus
                        value={this.state.username}
                      >
                        <Label>Username</Label>
                        <Input
                          spellCheck={false}
                          onContextMenu={showEditMenu}
                        />
                      </TextField>
                    </div>
                  )}

                  <div className="row-component">
                    <div className="password-text-box">
                      <TextField
                        className="text-box-component"
                        type={this.state.showPassword ? 'text' : 'password'}
                        onChange={this.onPasswordChange}
                        value={this.state.password}
                        {...controlAttributes({
                          describedby: 'generic-git-auth-password-description',
                        })}
                      >
                        <Label>Password</Label>
                        <Input
                          spellCheck={false}
                          onContextMenu={showEditMenu}
                        />
                      </TextField>
                      <Tooltip delay={400}>
                        <ToggleButton
                          className="button-component"
                          onChange={showPassword =>
                            this.setState({ showPassword })
                          }
                          onPress={event =>
                            event.target.parentElement
                              ?.querySelector('input')
                              ?.focus()
                          }
                        >
                          {({ isSelected }) => (
                            <>
                              <span className="sr-only">显示或隐藏密码</span>
                              <Octicon symbol={isSelected ? eye : eyeClosed} />
                            </>
                          )}
                        </ToggleButton>
                        <Tooltip.Content>显示或隐藏密码</Tooltip.Content>
                      </Tooltip>
                    </div>
                  </div>

                  <div className="row-component">
                    <div id="generic-git-auth-password-description">
                      Depending on your repository's hosting service, you might
                      need to use a Personal Access Token (PAT) as your
                      password. Learn more about creating a PAT in our{' '}
                      <Link
                        href="https://github.com/desktop/desktop/tree/development/docs/integrations"
                        className="link-button-component"
                        onClick={openExternalLink}
                      >
                        integration docs
                      </Link>
                      .
                    </div>
                  </div>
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
                      isDisabled={disabled}
                    >
                      确定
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

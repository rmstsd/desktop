import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { x as closeIcon } from '../octicons/octicons.generated'

import { showEditMenu } from '../lib/edit-menu'
import { TextField } from '../lib/antd-ui/textfield'
import { Input } from '../lib/antd-ui/input'
import { Tooltip } from '../lib/antd-ui/tooltip'
import { ToggleButton } from '../lib/antd-ui/toggle-button'
import { eye, eyeClosed } from '../octicons/octicons.generated'
import { Octicon } from '../octicons'
import { Checkbox } from '../lib/antd-ui/checkbox'
import { Label } from '../lib/antd-ui/label'
import { Modal } from '../lib/antd-ui/modal'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button } from '../lib/antd-ui/button'
import { interceptFormClick } from '../dialog/form-actions'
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
  readonly showPassword?: boolean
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
        className=""
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                SSH Key Passphrase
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
                  <div className="row-component ssh-key-passphrase-field">
                    <div className="password-text-box">
                      <TextField
                        className="text-box-component"
                        type={this.state.showPassword ? 'text' : 'password'}
                        onChange={this.onValueChanged}
                        value={this.state.passphrase}
                      >
                        <Label>{`Enter passphrase for key '${this.props.keyPath}':`}</Label>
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
                  <div className="row-component ssh-key-passphrase-preference">
                    <Checkbox
                      className="checkbox-component"
                      isSelected={this.state.rememberPassphrase}
                      onChange={this.onRememberPassphraseChanged}
                      onDoubleClick={event => event.stopPropagation()}
                    >
                      <Checkbox.Content>
                        <Checkbox.Control>
                          <Checkbox.Indicator />
                        </Checkbox.Control>
                        <Label>Remember passphrase</Label>
                      </Checkbox.Content>
                    </Checkbox>
                  </div>
                </Modal.Body>
                <Modal.Footer className="dialog-footer">
                  <ButtonGroup className="button-group">
                    <Button
                      variant="secondary"
                      className="button-component"
                      type="reset"
                      render={interceptFormClick(this.onCancel)}
                    >
                      取消
                    </Button>
                    <Button
                      variant="primary"
                      className="button-component"
                      type="submit"
                      isDisabled={this.state.passphrase.length === 0}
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

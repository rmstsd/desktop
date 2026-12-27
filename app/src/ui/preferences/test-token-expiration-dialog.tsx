import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { x as closeIcon } from '../octicons/octicons.generated'

import { ListBox } from '../lib/antd-ui/list-box'
import { Select } from '../lib/antd-ui/select'
import { Alert } from '../lib/antd-ui/alert'
import { stop as stopIcon } from '../octicons/octicons.generated'
import { Octicon } from '../octicons'
import { Modal } from '../lib/antd-ui/modal'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button as HeroButton } from '../lib/antd-ui/button'
import { Label } from '../lib/antd-ui/label'
import { Input } from '../lib/antd-ui/input'
import * as React from 'react'
import { Account, getAccountKey } from '../../models/account'
import { IAccountTokenExpiration } from '../../lib/credential-sessions'
import { Dispatcher } from '../dispatcher'

interface ITestTokenExpirationDialogProps {
  readonly accounts: ReadonlyArray<Account>
  readonly dispatcher: Pick<
    Dispatcher,
    | 'getAccountTokenExpirationForTesting'
    | 'setAccountTokenExpirationForTesting'
  >
  readonly onDismissed: () => void
}

interface ITestTokenExpirationDialogState {
  /** The selected account's `getAccountKey`, or '' when there is none. */
  readonly accountKey: string
  readonly expiration: IAccountTokenExpiration | null
  readonly dateTime: string
  readonly busy: boolean
  readonly error: string | null
  readonly message: string | null
}

function firstAccountKey(accounts: ReadonlyArray<Account>): string {
  const first = accounts.at(0)
  return first === undefined ? '' : getAccountKey(first)
}

function localDateTime(expiresAt: number | undefined): string {
  if (expiresAt === undefined) {
    return ''
  }
  const date = new Date(expiresAt)
  return new Date(expiresAt - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 19)
}

function describeExpiration(expiresAt: number | undefined): string {
  return expiresAt === undefined
    ? 'Unknown'
    : new Date(expiresAt).toLocaleString()
}

/** Session-only controls for exercising access-token expiration and renewal. */
export class TestTokenExpirationDialog extends React.Component<
  ITestTokenExpirationDialogProps,
  ITestTokenExpirationDialogState
> {
  private requestId = 0
  private readonly presets = [
    { label: 'Expired', onClick: () => this.usePreset(-1) },
    { label: 'In 10 min', onClick: () => this.usePreset(10) },
    { label: 'In 1h', onClick: () => this.usePreset(60) },
    { label: 'In 62 min', onClick: () => this.usePreset(62) },
    { label: 'In 8h', onClick: () => this.usePreset(480) },
  ]

  public constructor(props: ITestTokenExpirationDialogProps) {
    super(props)
    this.state = {
      accountKey: firstAccountKey(props.accounts),
      expiration: null,
      dateTime: '',
      busy: false,
      error: null,
      message: null,
    }
  }

  public componentDidMount() {
    void this.loadExpiration()
  }

  public componentDidUpdate(prevProps: ITestTokenExpirationDialogProps) {
    const account = this.getSelectedAccount()
    const previousAccount = prevProps.accounts.find(
      a => getAccountKey(a) === this.state.accountKey
    )
    if (
      account === undefined &&
      (this.state.accountKey !== '' || this.props.accounts.length > 0)
    ) {
      this.setState(
        { accountKey: firstAccountKey(this.props.accounts) },
        this.loadExpiration
      )
    } else if (account !== previousAccount) {
      void this.loadExpiration()
    }
  }

  public componentWillUnmount() {
    this.requestId++
  }

  public render() {
    const { expiration, busy, error, dateTime, message } = this.state
    const disabled = busy || expiration?.isRefreshable !== true
    return (
      <ModalHost
        id="test-token-expiration"
        onDismissed={this.props.onDismissed}
        onSubmit={this.onApply}
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                Test Token Expiration
              </Modal.Heading>
              <HeroButton
                variant="ghost"
                size="sm"
                className="close"
                onPress={dismiss}
              >
                <span className="sr-only">关闭</span>
                <Octicon symbol={closeIcon} />
              </HeroButton>
            </Modal.Header>
            <Form onSubmit={submit} onReset={dismiss}>
              <Fieldset>
                {error !== null && (
                  <Alert
                    status="danger"
                    className="dialog-banner dialog-error"
                    role="alert"
                  >
                    <Octicon symbol={stopIcon} />
                    <Alert.Content>{error}</Alert.Content>
                  </Alert>
                )}
                <Modal.Body className="dialog-content">
                  <p>
                    Change Desktop&apos;s local access-token expiration, not
                    GitHub&apos;s actual token lifetime. Overrides reset on
                    token renewal or app restart. No credentials are displayed
                    or saved by this dialog.
                  </p>
                  {this.props.accounts.length === 0 ? (
                    <p>
                      Sign in to an account with a refreshable token to test
                      expiration.
                    </p>
                  ) : (
                    <>
                      <div className="row-component">
                        <Select
                          className="select-component"
                          value={this.state.accountKey ?? null}
                          isDisabled={busy}
                          onChange={key => {
                            if (key !== null) {
                              this.onAccountChanged(String(key))
                            }
                          }}
                        >
                          <Label>Account</Label>
                          <Select.Trigger>
                            <Select.Value />
                            <Select.Indicator />
                          </Select.Trigger>
                          <Select.Popover>
                            <ListBox>
                              {this.props.accounts.map(account => (
                                <ListBox.Item
                                  key={getAccountKey(account)}
                                  id={String(getAccountKey(account))}
                                  textValue={[
                                    account.login,
                                    '(',
                                    account.friendlyEndpoint,
                                    ')',
                                  ]
                                    .filter(Boolean)
                                    .join('')}
                                >
                                  {account.login} ({account.friendlyEndpoint})
                                  <ListBox.ItemIndicator />
                                </ListBox.Item>
                              ))}
                            </ListBox>
                          </Select.Popover>
                        </Select>
                      </div>
                      {expiration !== null && (
                        <>
                          <p>
                            Current local expiry:{' '}
                            {describeExpiration(expiration.expiresAt)}
                            {expiration.isOverridden && ' (overridden)'}
                          </p>
                          {expiration.isOverridden && (
                            <p>
                              Original expiry:{' '}
                              {describeExpiration(expiration.originalExpiresAt)}
                            </p>
                          )}
                          {!expiration.isRefreshable && (
                            <p>
                              This account does not have a refreshable token.
                              Sign in again with short-lived tokens enabled to
                              test expiration.
                            </p>
                          )}
                        </>
                      )}
                      <div className="row-component">
                        <div className="text-box-component">
                          <Label htmlFor="test-token-expiration-date-time">
                            Expiration (local time)
                          </Label>
                          <Input
                            id="test-token-expiration-date-time"
                            type="datetime-local"
                            step={1}
                            value={dateTime}
                            disabled={disabled}
                            required
                            onChange={this.onDateTimeChanged}
                          />
                        </div>
                      </div>
                      <div className="row-component token-expiration-presets">
                        {this.presets.map(preset => (
                          <HeroButton
                            key={preset.label}
                            variant="secondary"
                            className="button-component"
                            type="button"
                            isDisabled={disabled}
                            onClick={preset.onClick}
                          >
                            {preset.label}
                          </HeroButton>
                        ))}
                      </div>
                      <p>
                        Ordinary requests refresh within 10 minutes of expiry.
                        Renewal happens when authenticated work next requests a
                        token.
                      </p>
                      <div className="row-component">
                        <HeroButton
                          variant="secondary"
                          className="button-component"
                          type="button"
                          isDisabled={busy || expiration?.isOverridden !== true}
                          onClick={this.onReset}
                        >
                          Reset override
                        </HeroButton>
                        <HeroButton
                          variant="secondary"
                          className="button-component"
                          type="button"
                          isDisabled={busy}
                          onClick={this.loadExpiration}
                        >
                          Reload details
                        </HeroButton>
                      </div>
                    </>
                  )}
                  {message !== null && <p role="status">{message}</p>}
                </Modal.Body>
                <Modal.Footer className="dialog-footer">
                  <ButtonGroup className="button-group">
                    <HeroButton
                      variant="secondary"
                      className="button-component"
                      type="reset"
                    >
                      Close
                    </HeroButton>
                    <HeroButton
                      variant="primary"
                      className="button-component"
                      type="submit"
                      isDisabled={
                        disabled || this.getChosenExpiration() === undefined
                      }
                    >
                      Apply expiry
                    </HeroButton>
                  </ButtonGroup>
                </Modal.Footer>
              </Fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private getSelectedAccount() {
    return this.props.accounts.find(
      a => getAccountKey(a) === this.state.accountKey
    )
  }

  private getChosenExpiration(): number | undefined {
    const value = new Date(this.state.dateTime).getTime()
    return Number.isSafeInteger(value) && value >= 0 ? value : undefined
  }

  private loadExpiration = async () => {
    const id = ++this.requestId
    const account = this.getSelectedAccount()
    this.setState({
      expiration: null,
      busy: account !== undefined,
      error: null,
      message: null,
    })
    if (account === undefined) {
      return
    }
    try {
      const expiration =
        await this.props.dispatcher.getAccountTokenExpirationForTesting(account)
      if (id === this.requestId) {
        this.setState({
          expiration,
          dateTime: localDateTime(expiration.expiresAt),
          busy: false,
        })
      }
    } catch (error) {
      log.error('Unable to read test token expiration', error)
      if (id === this.requestId) {
        this.setState({
          error:
            error instanceof Error
              ? error.message
              : 'Unable to read token expiration. See the log for details.',
          busy: false,
        })
      }
    }
  }

  private onAccountChanged = (value: string) => {
    this.setState({ accountKey: value }, this.loadExpiration)
  }

  private onDateTimeChanged = (event: React.ChangeEvent<HTMLInputElement>) => {
    this.setState({ dateTime: event.currentTarget.value, message: null })
  }

  private usePreset(minutes: number) {
    this.setState({
      dateTime: localDateTime(Date.now() + minutes * 60_000),
      message: null,
    })
  }

  private onApply = async () => {
    const expiresAt = this.getChosenExpiration()
    if (expiresAt === undefined) {
      this.setState({ error: 'Choose a valid token expiration date and time.' })
      return
    }
    await this.updateExpiration(expiresAt)
  }

  private onReset = () => this.updateExpiration(undefined)

  private async updateExpiration(expiresAt: number | undefined) {
    const account = this.getSelectedAccount()
    if (account === undefined) {
      this.setState({ error: 'Select a signed-in account.' })
      return
    }
    const id = ++this.requestId
    this.setState({ busy: true, error: null, message: null })
    try {
      const expiration =
        await this.props.dispatcher.setAccountTokenExpirationForTesting(
          account,
          expiresAt
        )
      if (id === this.requestId) {
        this.setState({
          expiration,
          dateTime: localDateTime(expiration.expiresAt),
          busy: false,
          message:
            expiresAt === undefined
              ? 'Original expiration restored.'
              : 'Expiration override applied.',
        })
      }
    } catch (error) {
      log.error('Unable to change test token expiration', error)
      if (id === this.requestId) {
        this.setState({
          error:
            error instanceof Error
              ? error.message
              : 'Unable to change token expiration. See the log for details.',
          busy: false,
        })
      }
    }
  }
}

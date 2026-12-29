import { Alert, Button, Flex, Form, Input, Select, Typography } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import { ModalHost } from '../window/modal-host'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'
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
  return expiresAt === undefined ? '未知' : new Date(expiresAt).toLocaleString()
}

/** Session-only controls for exercising access-token expiration and renewal. */
export class TestTokenExpirationDialog extends React.Component<
  ITestTokenExpirationDialogProps,
  ITestTokenExpirationDialogState
> {
  private requestId = 0
  private readonly presets = [
    { label: '已过期', onClick: () => this.usePreset(-1) },
    { label: '10 分钟后', onClick: () => this.usePreset(10) },
    { label: '1 小时后', onClick: () => this.usePreset(60) },
    { label: '62 分钟后', onClick: () => this.usePreset(62) },
    { label: '8 小时后', onClick: () => this.usePreset(480) },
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
    this.loadExpiration()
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
      this.loadExpiration()
    }
  }

  public componentWillUnmount() {
    this.requestId++
  }

  public render() {
    const { expiration, busy, error, dateTime, message, accountKey } =
      this.state
    const disabled = busy || expiration?.isRefreshable !== true
    return (
      <ModalHost
        className="test-token-expiration-dialog"
        id="test-token-expiration"
        onDismissed={this.props.onDismissed}
        onSubmit={this.onApply}
      >
        {({ headingId, dismiss }) => (
          <>
            <Flex
              className="dialog-header token-expiration-header"
              align="center"
              gap={token.marginXS}
              style={{
                padding: `${token.paddingSM}px ${token.paddingLG}px`,
                height: 'auto',
              }}
            >
              <Typography.Title
                level={5}
                id={headingId}
                style={{ margin: 0, flex: 1 }}
              >
                测试令牌过期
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
            <Form layout="vertical" onFinish={this.onApply} onReset={dismiss}>
              <Flex
                className="dialog-content token-expiration-settings"
                vertical={true}
                gap={token.marginSM}
                style={{
                  padding: token.paddingLG,
                  paddingTop: token.paddingXS,
                  overflow: 'auto',
                }}
              >
                <Typography.Paragraph
                  className="token-expiration-instructions"
                  style={{ margin: 0 }}
                >
                  仅修改 Desktop 本地记录的访问令牌过期时间，不影响 GitHub
                  上令牌的实际有效期。令牌续期或应用重启后，此设置会重置。此对话框不会显示或保存凭据。
                </Typography.Paragraph>
                {error !== null && (
                  <Alert type="error" showIcon={true} title={error} />
                )}
                {this.props.accounts.length === 0 ? (
                  <Alert
                    type="info"
                    showIcon={true}
                    title="请先登录具有可刷新令牌的账户，再测试过期行为。"
                  />
                ) : (
                  <>
                    <Form.Item
                      className="token-expiration-account-field"
                      label="账户"
                      style={{ marginBottom: 0 }}
                    >
                      <Select
                        value={accountKey}
                        disabled={busy}
                        onChange={this.onAccountChanged}
                        options={this.props.accounts.map(account => ({
                          value: getAccountKey(account),
                          label: `${account.login} (${account.friendlyEndpoint})`,
                        }))}
                      />
                    </Form.Item>
                    {expiration !== null && (
                      <Flex
                        className="token-expiration-details"
                        vertical={true}
                        gap={token.marginXXS}
                      >
                        <Typography.Text>
                          当前本地过期时间：
                          {describeExpiration(expiration.expiresAt)}
                          {expiration.isOverridden && '（已覆盖）'}
                        </Typography.Text>
                        {expiration.isOverridden && (
                          <Typography.Text type="secondary">
                            原始过期时间：
                            {describeExpiration(expiration.originalExpiresAt)}
                          </Typography.Text>
                        )}
                        {!expiration.isRefreshable && (
                          <Alert
                            type="info"
                            showIcon={true}
                            title="此账户没有可刷新的令牌。请启用短期令牌并重新登录，再测试过期行为。"
                          />
                        )}
                      </Flex>
                    )}
                    <Form.Item
                      className="token-expiration-time-field"
                      label="过期时间（本地时间）"
                      htmlFor="test-token-expiration-date-time"
                      style={{ marginBottom: 0 }}
                    >
                      <Input
                        id="test-token-expiration-date-time"
                        type="datetime-local"
                        step={1}
                        value={dateTime}
                        disabled={disabled}
                        required={true}
                        onChange={this.onDateTimeChanged}
                      />
                    </Form.Item>
                    <Flex
                      className="token-expiration-preset-actions"
                      gap={token.marginXS}
                      wrap={true}
                    >
                      {this.presets.map(preset => (
                        <Button
                          key={preset.label}
                          disabled={disabled}
                          onClick={preset.onClick}
                        >
                          {preset.label}
                        </Button>
                      ))}
                    </Flex>
                    <Typography.Text type="secondary">
                      普通请求会在令牌过期前 10
                      分钟内触发刷新。下次需要身份验证的操作请求令牌时，将执行续期。
                    </Typography.Text>
                    <Flex
                      className="token-expiration-reset-actions"
                      gap={token.marginXS}
                      wrap={true}
                    >
                      <Button
                        disabled={busy || expiration?.isOverridden !== true}
                        onClick={this.onReset}
                      >
                        恢复原始时间
                      </Button>
                      <Button disabled={busy} onClick={this.loadExpiration}>
                        重新加载详情
                      </Button>
                    </Flex>
                  </>
                )}
                {message !== null && (
                  <Alert type="success" showIcon={true} title={message} />
                )}
              </Flex>
              <Flex
                className="dialog-footer token-expiration-footer"
                justify="end"
                gap={token.marginXS}
                wrap={true}
                style={{
                  padding: `${token.paddingSM}px ${token.paddingLG}px`,
                  background: token.colorBgLayout,
                  borderTop: `${token.lineWidth}px solid ${token.colorBorderSecondary}`,
                }}
              >
                <Button htmlType="reset">关闭</Button>
                <Button
                  type="primary"
                  htmlType="submit"
                  disabled={
                    disabled || this.getChosenExpiration() === undefined
                  }
                >
                  应用过期时间
                </Button>
              </Flex>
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
              : '无法读取令牌过期时间，请查看日志了解详情。',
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
      this.setState({ error: '请选择有效的令牌过期日期和时间。' })
      return
    }
    await this.updateExpiration(expiresAt)
  }

  private onReset = () => this.updateExpiration(undefined)

  private async updateExpiration(expiresAt: number | undefined) {
    const account = this.getSelectedAccount()
    if (account === undefined) {
      this.setState({ error: '请选择已登录的账户。' })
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
              ? '已恢复原始过期时间。'
              : '已应用新的过期时间。',
        })
      }
    } catch (error) {
      log.error('Unable to change test token expiration', error)
      if (id === this.requestId) {
        this.setState({
          error:
            error instanceof Error
              ? error.message
              : '无法修改令牌过期时间，请查看日志了解详情。',
          busy: false,
        })
      }
    }
  }
}

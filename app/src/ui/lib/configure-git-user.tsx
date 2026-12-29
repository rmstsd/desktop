import { Button, Card, Flex, Form, Input, Radio, Select, Typography } from 'antd'
import * as React from 'react'
import { lookupPreferredEmail } from '../../lib/email'
import { formatCommitDate } from '../../lib/format-date'
import {
  isConfigFileLockError,
  parseConfigLockFilePathFromError,
} from '../../lib/git'
import { setGlobalConfigValue } from '../../lib/git/config'
import { Account, isDotComAccount } from '../../models/account'
import { IAvatarUser } from '../../models/avatar'
import { Octicon } from '../octicons'
import { gitCommit } from '../octicons/octicons.generated'
import { desktopToken as token } from './antd-theme'
import { Avatar } from './avatar'
import { ConfigLockFileExists } from './config-lock-file-exists'
import { showEditMenu } from './edit-menu'
import { GitEmailNotFoundWarning } from './git-email-not-found-warning'

interface IConfigureGitUserProps {
  readonly children?: React.ReactNode

  /** The logged-in accounts. */
  readonly accounts: ReadonlyArray<Account>

  /** Called after the user has chosen to save their config. */
  readonly onSave?: () => void

  /** The label for the button which saves config changes. */
  readonly saveLabel?: string

  readonly globalUserName: string | undefined
  readonly globalUserEmail: string | undefined
}

interface IConfigureGitUserState {
  readonly manualName: string
  readonly manualEmail: string

  readonly gitHubName: string
  readonly gitHubEmail: string

  readonly useGitHubAuthorInfo: boolean

  /**
   * If unable to save Git configuration values (name, email)
   * due to an existing configuration lock file this property
   * will contain the (fully qualified) path to said lock file
   * such that an error may be presented and the user given a
   * choice to delete the lock file.
   */
  readonly existingLockFilePath?: string
}

/**
 * A component which allows the user to configure their Git user.
 *
 * Additional actions are rendered next to the save button.
 */
export class ConfigureGitUser extends React.Component<
  IConfigureGitUserProps,
  IConfigureGitUserState
> {
  public constructor(props: IConfigureGitUserProps) {
    super(props)

    const account = this.account
    const preferredEmail = account ? lookupPreferredEmail(account) : ''

    this.state = {
      manualName: props.globalUserName || account?.name || account?.login || '',
      manualEmail: props.globalUserEmail || preferredEmail,
      useGitHubAuthorInfo: this.account !== null,
      gitHubName: account?.name || account?.login || '',
      gitHubEmail: preferredEmail,
    }
  }

  public async componentDidUpdate(prevProps: IConfigureGitUserProps) {
    if (
      this.props.accounts !== prevProps.accounts &&
      this.props.accounts.length > 0
    ) {
      if (this.props.accounts[0] !== prevProps.accounts[0]) {
        const account = this.props.accounts[0]
        const preferredEmail = lookupPreferredEmail(account)

        this.setState({
          useGitHubAuthorInfo: true,
          gitHubName: account.name || account.login,
          gitHubEmail: preferredEmail,
          ...(this.state.manualName.length === 0
            ? { manualName: account.name || account.login }
            : { manualName: this.state.manualName }),
          ...(this.state.manualEmail.length === 0
            ? { manualEmail: preferredEmail }
            : { manualEmail: this.state.manualEmail }),
        })
      }
    }

    const { globalUserName, globalUserEmail } = this.props

    if (globalUserName && globalUserName !== prevProps.globalUserName) {
      this.setState(prevState => ({
        manualName: prevState.manualName || globalUserName,
      }))
    }

    if (globalUserEmail && globalUserEmail !== prevProps.globalUserEmail) {
      this.setState(prevState => ({
        manualEmail: prevState.manualEmail || globalUserEmail,
      }))
    }
  }

  private get account(): Account | null {
    if (this.props.accounts.length === 0) {
      return null
    }

    return this.props.accounts[0]
  }

  private get author(): IAvatarUser {
    const { manualName, manualEmail, gitHubName, gitHubEmail } = this.state
    const account = this.state.useGitHubAuthorInfo ? this.account : null
    return {
      name: account ? gitHubName : manualName,
      email: account ? gitHubEmail : manualEmail,
      endpoint: account?.endpoint ?? null,
      avatarURL: account?.avatarURL,
    }
  }

  public render() {
    const { existingLockFilePath, useGitHubAuthorInfo } = this.state
    const author = this.author
    const { name, email } = author
    const account = this.account
    const useAccount = account !== null && useGitHubAuthorInfo

    return (
      <Form id="configure-git-user" layout="vertical" onFinish={this.save}>
        <Flex className="git-author-settings" vertical={true} gap={token.margin}>
          {account && this.renderAuthorOptions(account)}

          {existingLockFilePath && (
            <ConfigLockFileExists
              lockFilePath={existingLockFilePath}
              onLockFileDeleted={this.onLockFileDeleted}
              onError={this.onLockFileDeleteError}
            />
          )}

          <Form.Item
            className="git-author-name-field"
            label="姓名"
            htmlFor="git-user-name"
            style={{ margin: 0 }}
          >
            <Input
              id="git-user-name"
              autoFocus={account === null}
              readOnly={useAccount}
              value={name}
              onChange={event =>
                this.setState({ manualName: event.target.value })
              }
              placeholder="你的姓名"
              spellCheck={false}
              onContextMenu={showEditMenu}
            />
          </Form.Item>

          <Form.Item
            className="git-author-email-field"
            label="邮箱"
            htmlFor="git-user-email"
            style={{ margin: 0 }}
            help={
              account && !useAccount && email.trim() ? (
                <GitEmailNotFoundWarning accounts={[account]} email={email} />
              ) : null
            }
          >
            {useAccount ? (
              <Select
                id="git-user-email"
                value={email}
                onChange={gitHubEmail => this.setState({ gitHubEmail })}
                options={account.emails.map(e => ({ value: e.email }))}
              />
            ) : (
              <Input
                id="git-user-email"
                type="email"
                value={email}
                onChange={event =>
                  this.setState({ manualEmail: event.target.value })
                }
                placeholder="your-email@example.com"
                spellCheck={false}
                onContextMenu={showEditMenu}
              />
            )}
          </Form.Item>

          {this.renderExampleCommit(author)}

          <Flex
            className="git-author-actions"
            gap={token.marginSM}
            style={{ marginTop: token.marginXS }}
          >
            <Button
              type="primary"
              htmlType="submit"
              size="large"
              style={{ flex: 2, margin: 0 }}
            >
              {this.props.saveLabel || '保存'}
            </Button>
            {this.props.children}
          </Flex>
        </Flex>
      </Form>
    )
  }

  private renderAuthorOptions(account: Account) {
    const service = isDotComAccount(account) ? 'GitHub' : 'GitHub Enterprise'

    return (
      <Radio.Group
        value={this.state.useGitHubAuthorInfo}
        onChange={event =>
          this.setState({ useGitHubAuthorInfo: event.target.value })
        }
      >
        <Flex
          className="git-author-source-options"
          vertical={true}
          gap={token.marginXS}
        >
          <Radio value={true} autoFocus={true}>
            使用我的 {service} 账户中的姓名和邮箱
          </Radio>
          <Radio value={false}>手动配置</Radio>
        </Flex>
      </Radio.Group>
    )
  }

  private renderExampleCommit(author: IAvatarUser) {
    const { name, email } = author

    return (
      <Flex className="git-commit-preview" vertical={true} gap={token.marginXS}>
        <Typography.Text>提交示例</Typography.Text>
        <Card
          className="git-commit-preview-card"
          size="small"
          style={{ background: token.colorBgLayout }}
        >
          <Flex
            className="git-commit-preview-details"
            vertical={true}
            gap={token.marginXS}
          >
            <Flex
              className="git-commit-preview-header"
              align="center"
              justify="space-between"
              gap={token.marginXS}
              wrap={true}
            >
              <Flex
                className="git-commit-preview-summary"
                align="center"
                gap={token.marginXS}
                style={{ color: token.colorPrimary }}
              >
                <Octicon symbol={gitCommit} height={token.sizeMD} />
                <Typography.Text strong={true}>修复已知问题</Typography.Text>
              </Flex>
              <Typography.Text type="secondary">
                {formatCommitDate(new Date())}
              </Typography.Text>
            </Flex>
            <Flex
              className="git-commit-preview-author"
              align="center"
              gap={token.marginXS}
            >
              <Avatar
                user={email ? author : undefined}
                accounts={this.props.accounts}
                size={token.sizeMD}
                tooltip={false}
              />
              <Typography.Text
                type="secondary"
                ellipsis={{ tooltip: true }}
                style={{ minWidth: 0 }}
              >
                {name || '你的姓名'}
                {email && ` <${email}>`}
              </Typography.Text>
            </Flex>
          </Flex>
        </Card>
      </Flex>
    )
  }

  private onLockFileDeleted = () => {
    this.setState({ existingLockFilePath: undefined })
  }

  private onLockFileDeleteError = (e: Error) => {
    log.error('Failed to unlink config lock file', e)
    this.setState({ existingLockFilePath: undefined })
  }

  private save = async () => {
    const { name, email } = this.author

    try {
      if (name.length > 0 && name !== this.props.globalUserName) {
        await setGlobalConfigValue('user.name', name)
      }

      if (email.length > 0 && email !== this.props.globalUserEmail) {
        await setGlobalConfigValue('user.email', email)
      }
    } catch (e) {
      if (isConfigFileLockError(e)) {
        const lockFilePath = parseConfigLockFilePathFromError(e.result)

        if (lockFilePath !== null) {
          this.setState({ existingLockFilePath: lockFilePath })
          return
        }
      }
    }

    if (this.props.onSave) {
      this.props.onSave()
    }
  }
}

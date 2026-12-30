import { Badge, Button, Flex, Popover, Select, Typography } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import { openExternalLink } from '../lib/open-external-link'
import React from 'react'

import { IAvatarUser } from '../../models/avatar'
import { Avatar } from '../lib/avatar'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'

import { getConfigValue } from '../../lib/git/config'
import { Repository } from '../../models/repository'
import { RepoRulesMetadataFailures } from '../../models/repo-rules'
import { RepoRulesMetadataFailureList } from '../repository-rules/repo-rules-failure-list'
import {
  Account,
  getFriendlyEndpoint,
  IAccountIdentity,
} from '../../models/account'

const settingsLinkStyle: React.CSSProperties = {
  padding: 0,
  border: 0,
  height: 'auto',
  verticalAlign: 'baseline',
}

export type CommitMessageAvatarWarningType =
  | 'none'
  | 'misattribution'
  | 'disallowedEmail'

interface ICommitMessageAvatarState {
  readonly isPopoverOpen: boolean
  readonly popoverMaxHeight?: number

  /** Currently selected account email address. */
  readonly accountEmail: string

  /** Whether the git configuration is local to the repository or global  */
  readonly isGitConfigLocal: boolean
}

interface ICommitMessageAvatarProps {
  /** Assigned account whose Desktop-managed identity is used, if any. */
  readonly managedAccount?: IAccountIdentity
  readonly managedAccountSignedOut?: boolean
  /** The user whose avatar should be displayed. */
  readonly user?: IAvatarUser

  /** Current email address configured by the user. */
  readonly email?: string

  /**
   * Controls whether a warning should be displayed.
   * - 'none': No error is displayed, the field is valid.
   * - 'misattribution': The user's Git config emails don't match and the
   * commit may not be attributed to the user.
   * - 'disallowedEmail': A repository rule may prevent the user from
   * committing with the selected email address.
   */
  readonly warningType: CommitMessageAvatarWarningType

  /**
   * List of validations that failed for repo rules. Only used if
   * `warningType` is 'disallowedEmail'.
   */
  readonly emailRuleFailures?: RepoRulesMetadataFailures

  /**
   * Name of the current branch
   */
  readonly branch: string | null

  /** Whether or not the user's account is a GHE account. */
  readonly isEnterpriseAccount: boolean

  /** Email addresses available in the relevant GitHub (Enterprise) account. */
  readonly accountEmails: ReadonlyArray<string>

  /** Preferred email address from the user's account. */
  readonly preferredAccountEmail: string

  /**
   * The currently selected repository
   */
  readonly repository: Repository

  /** Whether the manual author controls are active. Defaults to true. */
  readonly isActive?: boolean

  readonly onUpdateEmail: (email: string) => void

  /**
   * Called when the user has requested to see the Git Config tab in the
   * repository settings dialog
   */
  readonly onOpenRepositorySettings: () => void

  /**
   * Called when the user has requested to see the Git tab in the user settings
   * dialog
   */
  readonly onOpenGitSettings: () => void

  readonly accounts: ReadonlyArray<Account>
}

/**
 * User avatar shown in the commit message area. It encapsulates not only the
 * user avatar, but also any badge and warning we might display to the user.
 */
export class CommitMessageAvatar extends React.Component<
  ICommitMessageAvatarProps,
  ICommitMessageAvatarState
> {
  private avatarButtonRef = React.createRef<HTMLButtonElement>()
  private gitConfigLocationRequestID = 0

  public constructor(props: ICommitMessageAvatarProps) {
    super(props)

    this.state = {
      isPopoverOpen: false,
      accountEmail: this.props.preferredAccountEmail,
      isGitConfigLocal: false,
    }
    if (props.isActive !== false) {
      this.determineGitConfigLocation()
    }
  }

  public componentDidUpdate(prevProps: ICommitMessageAvatarProps) {
    if (this.props.isActive === false && prevProps.isActive !== false) {
      this.gitConfigLocationRequestID++
    }
    if (this.props.isActive === false && this.state.isPopoverOpen) {
      this.closePopover()
    }

    if (
      this.props.isActive !== false &&
      (prevProps.isActive === false ||
        prevProps.managedAccount !== this.props.managedAccount ||
        this.props.user?.name !== prevProps.user?.name ||
        this.props.user?.email !== prevProps.user?.email ||
        this.props.repository.path !== prevProps.repository.path)
    ) {
      this.determineGitConfigLocation()
    }

    if (
      (this.props.preferredAccountEmail !== prevProps.preferredAccountEmail &&
        this.state.accountEmail === prevProps.preferredAccountEmail) ||
      (this.props.accountEmails !== prevProps.accountEmails &&
        !this.props.accountEmails.includes(this.state.accountEmail))
    ) {
      this.setState({ accountEmail: this.props.preferredAccountEmail })
    }
  }

  public componentWillUnmount() {
    this.gitConfigLocationRequestID++
  }

  private async determineGitConfigLocation() {
    const requestID = ++this.gitConfigLocationRequestID
    if (this.props.managedAccount !== undefined) {
      return
    }
    let isGitConfigLocal: boolean
    try {
      isGitConfigLocal = await this.isGitConfigLocal(requestID)
    } catch (error) {
      // The repository can disappear while a previous form is unmounting.
      if (requestID !== this.gitConfigLocationRequestID) {
        return
      }
      throw error
    }
    if (
      this.avatarButtonRef.current !== null &&
      requestID === this.gitConfigLocationRequestID
    ) {
      this.setState({ isGitConfigLocal })
    }
  }

  private isGitConfigLocal = async (requestID: number) => {
    const { repository } = this.props
    const localName = await getConfigValue(repository, 'user.name', true)
    if (
      requestID !== this.gitConfigLocationRequestID ||
      this.props.isActive === false
    ) {
      return false
    }
    const localEmail = await getConfigValue(repository, 'user.email', true)
    return localName !== null || localEmail !== null
  }

  public render() {
    const { user, accounts, warningType, isActive } = this.props
    const open = isActive !== false && this.state.isPopoverOpen
    const label = {
      none: '查看提交作者信息',
      misattribution: '提交可能无法正确关联到你的账户。查看警告。',
      disallowedEmail: '不允许使用此邮箱。查看警告。',
    }[warningType]

    return (
      <Flex
        className="commit-message-avatar-component"
        flex="none"
        align="center"
        onKeyDown={this.onKeyDown}
      >
        <Popover
          trigger="click"
          placement="top"
          open={open}
          onOpenChange={this.onOpenChange}
          onPopupAlign={this.onPopoverAlign}
          destroyOnHidden
          classNames={{ root: 'commit-message-avatar-overlay' }}
          styles={{
            root: {
              paddingInline: token.paddingXS,
              maxWidth: `min(28em, calc(100vw - ${token.marginSM * 2}px))`,
              overflowWrap: 'anywhere',
            },
            container: {
              maxHeight: this.state.popoverMaxHeight,
              overflowY: 'auto',
            },
          }}
          title={this.renderPopoverTitle()}
          content={
            <Flex
              className="commit-author-details"
              vertical
              gap={token.marginXS}
            >
              {warningType === 'none'
                ? this.renderGitConfigPopover()
                : this.renderWarningPopover()}
            </Flex>
          }
        >
          <Button
            ref={this.avatarButtonRef}
            className="avatar-button"
            type="text"
            shape="circle"
            title={open ? undefined : label}
            style={{
              width: token.controlHeight,
              height: token.controlHeight,
              padding: 0,
              background: open ? token.colorPrimaryBg : undefined,
              borderColor: open ? token.colorPrimaryBorder : undefined,
            }}
            icon={
              <Badge count={this.renderWarningBadge()}>
                <Avatar
                  accounts={accounts}
                  user={user}
                  size={token.controlHeightSM}
                  title={null}
                />
              </Badge>
            }
          />
        </Popover>
      </Flex>
    )
  }

  private renderWarningBadge() {
    const { warningType, emailRuleFailures } = this.props
    if (warningType === 'none') return null
    const isError =
      warningType === 'disallowedEmail' && emailRuleFailures?.status === 'fail'

    return (
      <span
        className="commit-author-warning"
        style={{
          display: 'flex',
          borderRadius: token.borderRadiusLG,
          background: token.colorBgContainer,
          color: isError ? token.colorError : token.colorWarning,
        }}
      >
        <Octicon
          symbol={isError ? octicons.stop : octicons.alert}
          height={token.fontSize}
        />
      </span>
    )
  }

  private onOpenChange = (open: boolean) => {
    this.setState({ isPopoverOpen: open && this.props.isActive !== false })
  }

  private closePopover = () => this.onOpenChange(false)

  // Ant Design can flip the popover below the avatar. Keep the larger side
  // available for the content, leaving room for the arrow and window edge.
  private onPopoverAlign = () => {
    const button = this.avatarButtonRef.current
    if (!button) return
    const { top, bottom } = button.getBoundingClientRect()
    const space = Math.max(top, window.innerHeight - bottom)
    const popoverMaxHeight = Math.floor(space - token.marginLG)
    if (popoverMaxHeight !== this.state.popoverMaxHeight) {
      this.setState({ popoverMaxHeight })
    }
  }

  private onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape' && this.state.isPopoverOpen) {
      event.preventDefault()
      event.stopPropagation()
      this.closePopover()
      this.avatarButtonRef.current?.focus()
    }
  }

  private renderPopoverTitle() {
    const { warningType, user } = this.props
    if (warningType === 'misattribution') {
      return '此提交将无法正确关联到你的账户'
    }
    if (warningType === 'disallowedEmail') return '不允许使用此邮箱'
    if (!user) return '未知用户'
    return user.name ? `以 ${user.name} 的身份提交` : `使用 ${user.email} 提交`
  }

  private renderGitConfigPopover() {
    const { managedAccount, user, email } = this.props
    const { isGitConfigLocal } = this.state
    const settingsName = __DARWIN__ ? '设置' : '选项'
    const authorEmail = email || user?.email

    return (
      <>
        {authorEmail && (!user || user.name) && (
          <Typography.Text type="secondary">{authorEmail}</Typography.Text>
        )}
        {managedAccount ? (
          this.renderManagedIdentityInfo()
        ) : isGitConfigLocal ? (
          <span>你可以在“仓库设置”中修改此仓库的本地 Git 配置。</span>
        ) : (
          <>
            <span>在“{settingsName}”的“Git”选项卡中修改全局 Git 配置。</span>
            {this.renderRepositorySettingsLink()}
          </>
        )}
        <Flex
          className="commit-identity-actions"
          justify="end"
          wrap
          gap={token.marginXS}
        >
          <Button onClick={this.closePopover}>取消</Button>
          <Button type="primary" onClick={this.onOpenGitSettings}>
            {managedAccount
              ? '编辑账户的提交身份'
              : isGitConfigLocal
                ? '打开仓库设置'
                : '打开 Git 设置'}
          </Button>
        </Flex>
      </>
    )
  }

  private renderRepositorySettingsLink() {
    return (
      <Typography.Text type="secondary">
        你可以在
        <Button
          type="link"
          style={settingsLinkStyle}
          onClick={this.onRepositorySettingsClick}
        >
          仓库设置
        </Button>
        中为此仓库单独设置邮箱。
      </Typography.Text>
    )
  }

  private renderWarningPopover() {
    const {
      warningType,
      emailRuleFailures,
      managedAccount,
      email,
      accountEmails,
      isEnterpriseAccount,
      user,
      branch,
      repository,
    } = this.props
    const emailSource = (
      <>
        {managedAccount ? '此账户提交身份中的邮箱' : 'Git 配置中的邮箱'}（
        {email}）
      </>
    )
    const hasEmails = accountEmails.length > 0

    return (
      <>
        {warningType === 'misattribution' ? (
          <div className="commit-email-mismatch">
            {emailSource}与你的 GitHub{isEnterpriseAccount && ' Enterprise'}{' '}
            账户
            {user?.name && `（${user.name}）`}不匹配。
            <Typography.Link
              href="https://docs.github.com/en/github/committing-changes-to-your-project/why-are-my-commits-linked-to-the-wrong-user"
              onClick={openExternalLink}
              style={{ whiteSpace: 'nowrap' }}
            >
              了解详情
            </Typography.Link>
          </div>
        ) : emailRuleFailures && branch && repository.gitHubRepository ? (
          <RepoRulesMetadataFailureList
            repository={repository.gitHubRepository}
            branch={branch}
            failures={emailRuleFailures}
            leadingText={emailSource}
          />
        ) : (
          <span>{emailSource}不符合仓库规则。</span>
        )}
        {hasEmails && (
          <Flex
            className="commit-account-email-picker"
            vertical
            gap={token.marginXXS}
          >
            <Typography.Text strong>账户邮箱</Typography.Text>
            <Select
              value={this.state.accountEmail || undefined}
              options={accountEmails.map(value => ({ value, label: value }))}
              onChange={accountEmail => this.setState({ accountEmail })}
              style={{ width: '100%' }}
            />
          </Flex>
        )}
        {managedAccount
          ? this.renderManagedIdentityInfo()
          : this.renderRepositorySettingsLink()}
        <Flex
          className="commit-email-warning-actions"
          justify="end"
          wrap
          gap={token.marginXS}
        >
          <Button onClick={this.closePopover}>忽略</Button>
          {hasEmails && (
            <Button type="primary" onClick={this.onUpdateEmailClick}>
              更新邮箱
            </Button>
          )}
        </Flex>
      </>
    )
  }

  private renderManagedIdentityInfo() {
    const account = this.props.managedAccount
    if (account === undefined) return null
    return (
      <>
        <span>
          此仓库关联的账户是 {getFriendlyEndpoint(account.endpoint)} 上的 @
          {account.login}。GitHub Desktop 会使用该账户已保存的提交身份。
        </span>
        {this.props.managedAccountSignedOut && (
          <Typography.Text type="warning">
            此账户已退出登录。GitHub Desktop
            仍会使用已保存的提交身份。请登录以确认此邮箱是否已在 GitHub
            上关联到该账户。
          </Typography.Text>
        )}
        <Typography.Text type="secondary">
          你可以在
          <Button
            type="link"
            style={settingsLinkStyle}
            onClick={this.onOpenGitSettings}
          >
            {__DARWIN__ ? '设置' : '选项'} &gt; Git
          </Button>
          中编辑提交身份。更改也会应用于关联此账户的其他仓库。
        </Typography.Text>
      </>
    )
  }

  private onRepositorySettingsClick = () => {
    this.closePopover()
    this.props.onOpenRepositorySettings()
  }

  private onOpenGitSettings = () => {
    this.closePopover()
    if (
      this.props.managedAccount === undefined &&
      this.state.isGitConfigLocal
    ) {
      this.props.onOpenRepositorySettings()
    } else {
      this.props.onOpenGitSettings()
    }
  }

  private onUpdateEmailClick = () => {
    this.closePopover()

    if (this.props.email !== this.state.accountEmail) {
      this.props.onUpdateEmail(this.state.accountEmail)
    }
  }
}

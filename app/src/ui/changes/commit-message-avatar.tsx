import { Popover } from '../lib/antd-ui/popover'
import { controlAttributes } from '../lib/aria-types'
import { Link } from '../lib/antd-ui/link'
import { openExternalLink } from '../lib/open-external-link'
import { ListBox } from '../lib/antd-ui/list-box'
import { Select } from '../lib/antd-ui/select'
import { Label } from '../lib/antd-ui/label'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button as HeroButton } from '../lib/antd-ui/button'
import { interceptFormClick } from '../dialog/form-actions'
import React from 'react'

import { IAvatarUser } from '../../models/avatar'
import { Avatar } from '../lib/avatar'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'

import { getConfigValue } from '../../lib/git/config'
import { Repository } from '../../models/repository'
import classNames from 'classnames'
import { RepoRulesMetadataFailures } from '../../models/repo-rules'
import { RepoRulesMetadataFailureList } from '../repository-rules/repo-rules-failure-list'
import {
  Account,
  getFriendlyEndpoint,
  IAccountIdentity,
} from '../../models/account'

export type CommitMessageAvatarWarningType =
  | 'none'
  | 'misattribution'
  | 'disallowedEmail'

interface ICommitMessageAvatarState {
  readonly isPopoverOpen: boolean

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
  private avatarButtonRef: HTMLButtonElement | null = null
  private warningBadgeRef = React.createRef<HTMLDivElement>()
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
      this.avatarButtonRef !== null &&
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

  private onButtonRef = (buttonRef: HTMLButtonElement | null) => {
    this.avatarButtonRef = buttonRef
  }

  public render() {
    const { warningType, user } = this.props

    let ariaLabel = ''
    switch (warningType) {
      case 'none':
        ariaLabel = '查看提交作者信息'
        break

      case 'misattribution':
        ariaLabel = '提交可能无法正确关联到你的账户。查看警告。'
        break

      case 'disallowedEmail':
        ariaLabel = '不允许使用此邮箱。查看警告。'
        break
    }

    const classes = classNames('commit-message-avatar-component', {
      misattributed: warningType !== 'none',
    })

    return (
      <div className={classes}>
        <HeroButton
          variant="secondary"
          className="button-component avatar-button"
          ref={this.onButtonRef}
          onClick={this.onAvatarClick}
          {...controlAttributes({ label: ariaLabel })}
        >
          {warningType !== 'none' && this.renderWarningBadge()}
          <Avatar accounts={this.props.accounts} user={user} title={null} />
        </HeroButton>
        {this.props.isActive !== false &&
          this.state.isPopoverOpen &&
          this.renderPopover()}
      </div>
    )
  }

  private renderWarningBadge() {
    const { warningType, emailRuleFailures } = this.props

    // the parent component only renders this one if an error/warning is present, so we
    // only need to check which of the two it is here
    const isError =
      warningType === 'disallowedEmail' && emailRuleFailures?.status === 'fail'
    const classes = classNames('warning-badge', {
      error: isError,
      warning: !isError,
    })
    const symbol = isError ? octicons.stop : octicons.alert

    return (
      <div className={classes} ref={this.warningBadgeRef}>
        <Octicon symbol={symbol} />
      </div>
    )
  }

  private openPopover = () => {
    this.setState(prevState => {
      if (prevState.isPopoverOpen === false) {
        return { isPopoverOpen: true }
      }
      return null
    })
  }

  private closePopover = () => {
    this.setState(prevState => {
      if (prevState.isPopoverOpen) {
        return { isPopoverOpen: false }
      }
      return null
    })
  }

  private onAvatarClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault()
    if (this.props.isActive === false) {
      return
    }
    if (this.state.isPopoverOpen) {
      this.closePopover()
    } else {
      this.openPopover()
    }
  }

  private renderGitConfigPopover() {
    if (this.props.managedAccount !== undefined) {
      return (
        <>
          <p>提交邮箱为 {this.props.email}</p>
          {this.renderManagedIdentityInfo()}
          <div className="row-component button-row managed-identity-controls">
            <ButtonGroup className="button-group managed-identity-actions">
              <HeroButton
                variant="secondary"
                className="button-component"
                type="reset"
                render={interceptFormClick(this.onIgnoreClick)}
              >
                取消
              </HeroButton>
              <HeroButton
                variant="primary"
                className="button-component"
                type="submit"
                render={interceptFormClick(this.onOpenGitSettings)}
              >
                编辑账户的提交身份
              </HeroButton>
            </ButtonGroup>
          </div>
        </>
      )
    }
    const { user } = this.props
    const { isGitConfigLocal } = this.state

    const settingsName = __DARWIN__ ? '设置' : '选项'

    return (
      <>
        <p>{user && user.name && `提交邮箱为 ${user.email}`}</p>

        <p>
          {isGitConfigLocal
            ? '你可以在“仓库设置”中修改此仓库的本地 Git 配置。'
            : `你可以在“${settingsName}”的“Git”选项卡中修改全局 Git 配置。`}
        </p>

        {!isGitConfigLocal && (
          <p className="secondary-text">
            你也可以在
            <HeroButton
              variant="ghost"
              className="link-button-component"
              onClick={this.onRepositorySettingsClick}
            >
              仓库设置
            </HeroButton>
            中为此仓库单独设置邮箱。
          </p>
        )}
        <div className="row-component button-row commit-identity-actions">
          <ButtonGroup className="button-group">
            <HeroButton
              variant="secondary"
              className="button-component"
              type="reset"
              render={interceptFormClick(this.onIgnoreClick)}
            >
              取消
            </HeroButton>
            <HeroButton
              variant="primary"
              className="button-component"
              type="submit"
              render={interceptFormClick(this.onOpenGitSettings)}
            >
              {isGitConfigLocal ? '打开仓库设置' : '打开 Git 设置'}
            </HeroButton>
          </ButtonGroup>
        </div>
      </>
    )
  }

  private renderWarningPopover() {
    const { warningType, emailRuleFailures } = this.props

    const sharedHeader = (
      <>
        {this.props.managedAccount === undefined
          ? '全局 Git 配置中的邮箱'
          : '此账户提交身份中的邮箱'}
        （<span className="git-email">{this.props.email}</span>）
      </>
    )

    const hasEmails = this.props.accountEmails.length > 0

    const sharedFooter = (
      <>
        {hasEmails && (
          <div className="row-component commit-account-email-picker">
            <Select
              className="select-component"
              value={this.state.accountEmail ?? null}
              onChange={key => {
                if (key !== null) {
                  this.onSelectedGitHubEmailChange(String(key))
                }
              }}
            >
              <Label>账户邮箱</Label>
              <Select.Trigger>
                <Select.Value />
                <Select.Indicator />
              </Select.Trigger>
              <Select.Popover>
                <ListBox>
                  {this.props.accountEmails.map(n => (
                    <ListBox.Item key={n} id={String(n)} textValue={String(n)}>
                      {n}
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>
          </div>
        )}
        {this.props.managedAccount !== undefined ? (
          this.renderManagedIdentityInfo()
        ) : (
          <div className="row-component commit-email-settings">
            <div className="secondary-text">
              你{hasEmails && '也'}可以在
              <HeroButton
                variant="ghost"
                className="link-button-component"
                onClick={this.onRepositorySettingsClick}
              >
                仓库设置
              </HeroButton>
              中为此仓库单独设置邮箱。
            </div>
          </div>
        )}
        <div className="row-component button-row commit-email-warning-actions">
          <HeroButton
            variant="secondary"
            className="button-component"
            type="button"
            onClick={this.onIgnoreClick}
          >
            忽略
          </HeroButton>
          {hasEmails && (
            <HeroButton
              variant="primary"
              className="button-component"
              type="submit"
              render={props => (
                <button {...props} onClickCapture={this.onUpdateEmailClick} />
              )}
            >
              更新邮箱
            </HeroButton>
          )}
        </div>
      </>
    )

    if (warningType === 'misattribution') {
      const accountTypeSuffix = this.props.isEnterpriseAccount
        ? ' Enterprise'
        : ''

      const userName = this.props.user?.name

      return (
        <>
          <div className="row-component commit-email-mismatch">
            <div className="commit-email-mismatch-message">
              {sharedHeader}与你的 GitHub{accountTypeSuffix} 账户
              {userName && `（${userName}）`}不匹配。
              <Link
                href="https://docs.github.com/en/github/committing-changes-to-your-project/why-are-my-commits-linked-to-the-wrong-user"
                className="link-button-component"
                onClick={openExternalLink}
                {...controlAttributes({ label: '详细了解提交如何关联到账户' })}
              >
                了解详情
              </Link>
            </div>
          </div>
          {sharedFooter}
        </>
      )
    } else if (
      warningType === 'disallowedEmail' &&
      emailRuleFailures &&
      this.props.branch &&
      this.props.repository.gitHubRepository
    ) {
      return (
        <>
          <RepoRulesMetadataFailureList
            repository={this.props.repository.gitHubRepository}
            branch={this.props.branch}
            failures={emailRuleFailures}
            leadingText={sharedHeader}
          />
          {sharedFooter}
        </>
      )
    }

    return
  }

  private renderManagedIdentityInfo() {
    const account = this.props.managedAccount
    if (account === undefined) {
      return null
    }
    return (
      <>
        <p>
          此仓库关联的账户是 {getFriendlyEndpoint(account.endpoint)} 上的 @
          {account.login}。GitHub Desktop 会使用该账户已保存的提交身份。
        </p>
        {this.props.managedAccountSignedOut && (
          <p>
            此账户已退出登录。GitHub Desktop
            仍会使用已保存的提交身份。请登录以确认此邮箱是否已在 GitHub
            上关联到该账户。
          </p>
        )}
        <p className="secondary-text">
          你可以在
          <HeroButton
            variant="ghost"
            className="link-button-component"
            onClick={this.onOpenGitSettings}
          >
            {__DARWIN__ ? '设置' : '选项'} &gt; Git
          </HeroButton>
          中编辑提交身份。更改也会应用于关联此账户的其他仓库。
        </p>
      </>
    )
  }

  private getCommittingAsTitle(): string | React.JSX.Element | undefined {
    const { user } = this.props

    if (user === undefined) {
      return '未知用户'
    }

    const { name, email } = user

    if (name) {
      return (
        <>
          以 <strong>{name}</strong> 的身份提交
        </>
      )
    }

    return <>使用 {email} 提交</>
  }

  private renderPopover() {
    const { warningType } = this.props

    let header: string | React.JSX.Element | undefined = ''
    switch (this.props.warningType) {
      case 'misattribution':
        header = '此提交将无法正确关联到你的账户'
        break

      case 'disallowedEmail':
        header = '不允许使用此邮箱'
        break

      default:
        header = this.getCommittingAsTitle()
        break
    }

    return (
      <Popover.Content
        isOpen
        triggerRef={{
          current:
            warningType !== 'none'
              ? this.warningBadgeRef.current
              : this.avatarButtonRef,
        }}
        placement="right bottom"
        containerPadding={10}
        onOpenChange={open => {
          if (!open) this.closePopover()
        }}
        className="popover popover-component commit-message-avatar-overlay"
      >
        <Popover.Arrow />
        <Popover.Dialog
          className="popover-content"
          {...controlAttributes({ labelledby: 'commit-avatar-popover-header' })}
        >
          <h3 id="commit-avatar-popover-header">{header}</h3>

          {warningType !== 'none'
            ? this.renderWarningPopover()
            : this.renderGitConfigPopover()}
        </Popover.Dialog>
      </Popover.Content>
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

  private onIgnoreClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault()
    this.closePopover()
  }

  private onUpdateEmailClick = async (
    event: React.MouseEvent<HTMLButtonElement>
  ) => {
    event.preventDefault()
    this.closePopover()

    if (this.props.email !== this.state.accountEmail) {
      this.props.onUpdateEmail(this.state.accountEmail)
    }
  }

  private onSelectedGitHubEmailChange = (email: string) => {
    if (email) {
      this.setState({ accountEmail: email })
    }
  }
}

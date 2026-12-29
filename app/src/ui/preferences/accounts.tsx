import { Button, Flex, Typography } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import { SettingsList } from '../lib/settings-list'
import * as React from 'react'
import { Account, getAccountKey, isDotComAccount } from '../../models/account'
import { IAvatarUser } from '../../models/avatar'
import { lookupPreferredEmail } from '../../lib/email'
import { getHTMLURL } from '../../lib/api'

import { DialogPreferredFocusClassName } from '../window/modal-host'
import { Avatar } from '../lib/avatar'
import { IMenuItem, showContextualMenu } from '../../lib/menu-item'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'

interface IAccountsProps {
  readonly accounts: ReadonlyArray<Account>

  readonly onDotComSignIn: () => void
  readonly onEnterpriseSignIn: () => void
  readonly onLogout: (account: Account) => void
  readonly onManageRepositories: (account: Account) => void
}

/**
 * Get the host to show for an account: GitHub.com, or the Enterprise host
 * including any non-default port.
 */
function getAccountHost(account: Account): string {
  return isDotComAccount(account)
    ? 'GitHub.com'
    : new URL(getHTMLURL(account.endpoint)).host
}

/**
 * Sort accounts with GitHub.com first, then by host alphabetically.
 *
 * Accounts on the same host keep their relative order.
 */
export function sortAccountsForDisplay(
  accounts: ReadonlyArray<Account>
): ReadonlyArray<Account> {
  return [...accounts].sort((x, y) => {
    const xDotCom = isDotComAccount(x)
    if (xDotCom !== isDotComAccount(y)) {
      return xDotCom ? -1 : 1
    }
    return getAccountHost(x).localeCompare(getAccountHost(y))
  })
}

export class Accounts extends React.Component<IAccountsProps, {}> {
  public render() {
    const accounts = sortAccountsForDisplay(this.props.accounts)

    return (
      <Flex
        className="dialog-content accounts-tab"
        vertical={true}
        gap={token.marginSM}
        style={{
          padding: token.paddingLG,
          paddingTop: token.paddingXS,
          minWidth: 0,
        }}
      >
        <Flex className="accounts-header" align="start" gap={token.marginXS}>
          <div className="accounts-header-text">
            <h2 id="accounts-heading">账户</h2>
            <p className="accounts-description">
              登录 GitHub.com 或 GitHub Enterprise 以访问你的仓库。
            </p>
          </div>
          <Button
            className={`add-account-button ${DialogPreferredFocusClassName}`}
            onClick={this.showAddAccountMenu}
          >
            <Octicon symbol={octicons.plus} />
            添加账户
            <Octicon symbol={octicons.triangleDown} />
          </Button>
        </Flex>
        <SettingsList
          className="accounts-list"
          rowCount={accounts.length}
          getRow={index => this.getAccountRow(accounts[index])}
          empty={
            <Typography.Text className="accounts-empty" type="secondary">
              你尚未登录任何账户。
            </Typography.Text>
          }
        />
      </Flex>
    )
  }

  private getAccountRow(account: Account) {
    const avatarUser: IAvatarUser = {
      name: account.name,
      email: lookupPreferredEmail(account),
      avatarURL: account.avatarURL || undefined,
      endpoint: account.endpoint,
    }

    return {
      key: getAccountKey(account),
      avatar: (
        <Avatar
          accounts={this.props.accounts}
          user={avatarUser}
          size={token.controlHeightLG}
        />
      ),
      title: account.name || account.login,
      description: `@${account.login} · ${getAccountHost(account)}`,
      actions: [
        {
          title: `@${account.login} 的账户操作`,
          icon: octicons.kebabHorizontal,
          onClick: this.showAccountMenu(account),
        },
      ],
    }
  }

  private showAddAccountMenu = () => {
    const items: ReadonlyArray<IMenuItem> = [
      {
        label: 'GitHub.com',
        action: () => this.props.onDotComSignIn(),
      },
      {
        label: 'GitHub Enterprise',
        action: () => this.props.onEnterpriseSignIn(),
      },
    ]
    showContextualMenu(items)
  }

  private showAccountMenu = (account: Account) => {
    return () => {
      const items: ReadonlyArray<IMenuItem> = [
        {
          label: '管理仓库',
          action: () => this.props.onManageRepositories(account),
        },
        { type: 'separator' },
        {
          label: '退出登录',
          action: () => this.props.onLogout(account),
        },
      ]
      showContextualMenu(items)
    }
  }
}

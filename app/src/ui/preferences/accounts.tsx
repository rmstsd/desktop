import { Button } from '../lib/antd-ui/button'
import classNames from 'classnames'
import { controlAttributes } from '../lib/aria-types'
import { Tooltip } from '../lib/antd-ui/tooltip'
import { Modal } from '../lib/antd-ui/modal'
import { Surface } from '../lib/antd-ui/surface'
import * as React from 'react'
import { Account, isDotComAccount } from '../../models/account'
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
      <Modal.Body className="dialog-content accounts-tab">
        <div className="accounts-header">
          <div className="accounts-header-text">
            <h2 id="accounts-heading">账户</h2>
            <p className="accounts-description">
              登录 GitHub.com 或 GitHub Enterprise 以访问你的仓库。
            </p>
          </div>
          <Button
            variant="secondary"
            className={classNames(
              'button-component',
              `add-account-button ${DialogPreferredFocusClassName}`
            )}
            onClick={this.showAddAccountMenu}
            {...controlAttributes({ haspopup: 'menu' })}
          >
            <Octicon symbol={octicons.plus} />
            添加账户
            <Octicon symbol={octicons.triangleDown} />
          </Button>
        </div>
        {accounts.length === 0 ? (
          <Surface className="accounts-list accounts-empty">
            你尚未登录任何账户。
          </Surface>
        ) : (
          <ul className="accounts-list" aria-labelledby="accounts-heading">
            {accounts.map(this.renderAccount)}
          </ul>
        )}
      </Modal.Body>
    )
  }

  private renderAccount = (account: Account) => {
    const avatarUser: IAvatarUser = {
      name: account.name,
      email: lookupPreferredEmail(account),
      avatarURL: account.avatarURL,
      endpoint: account.endpoint,
    }

    return (
      <li
        key={JSON.stringify([
          account.endpoint.toLowerCase(),
          account.login.toLowerCase(),
        ])}
        className="account-info"
      >
        <Avatar accounts={this.props.accounts} user={avatarUser} />
        <div className="user-info">
          <div className="name">{account.name}</div>
          <div className="login">
            @{account.login}
            <span className="host"> · {getAccountHost(account)}</span>
          </div>
        </div>
        <Tooltip delay={400} isDisabled={!`@${account.login} 的账户操作`}>
          <Button
            variant="secondary"
            className="button-component account-actions-button"
            onClick={this.showAccountMenu(account)}
            {...controlAttributes({
              label: `@${account.login} 的账户操作`,
              haspopup: 'menu',
            })}
          >
            <Octicon symbol={octicons.kebabHorizontal} />
          </Button>
          <Tooltip.Content>{`@${account.login} 的账户操作`}</Tooltip.Content>
        </Tooltip>
      </li>
    )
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

import { Button, Flex } from 'antd'
import { dialogStyles } from '../lib/antd-theme'
import classNames from 'classnames'
import * as React from 'react'
import type { IBYOKProvider } from '../../lib/copilot/byok'
import { isGHES } from '../../lib/endpoint-capabilities'
import {
  type CopilotFeature,
  getCopilotAccountCacheKey,
  type CopilotModelsByAccount,
  type CopilotModelSelections,
  type CopilotModelSelectionsByAccount,
  type CopilotQuotaSnapshotsByAccount,
  type CopilotQuotaSnapshots,
} from '../../lib/stores/copilot-store'
import {
  CopilotLicenseTypeNoAccess,
  isDotComAccount,
  isEnterpriseAccount,
  type Account,
} from '../../models/account'
import { DialogPreferredFocusClassName } from '../window/modal-host'

import type { Model } from '../../lib/copilot/types'
import { CopilotUserSettings } from './copilot-user-settings'
import { SnapshotCard } from './snapshot-card'

interface ICopilotPreferencesProps {
  readonly selectedCopilotModelsByAccount: CopilotModelSelectionsByAccount
  readonly copilotModelsByAccount: CopilotModelsByAccount
  readonly copilotQuotaSnapshotsByAccount: CopilotQuotaSnapshotsByAccount
  readonly accounts: ReadonlyArray<Account>
  readonly byokProviders: ReadonlyArray<IBYOKProvider>
  readonly showBYOKSettings: boolean
  readonly onSignIn: () => void
  readonly onOpenCopilotPlans: () => void
  readonly onOpenCopilotFeatureSettings: () => void
  readonly alwaysUseCopilotForConflictResolution: boolean
  readonly onSelectedCopilotModelChanged: (
    account: Account,
    feature: CopilotFeature,
    model: string | null
  ) => void
  readonly onAlwaysUseCopilotForConflictResolutionChanged: (
    checked: boolean
  ) => void
  readonly onConfigureCustomProviders: () => void
  readonly onConfigureModels: (account: Account) => void
}

type CopilotAccessState =
  | 'signed-out'
  | 'checking'
  | 'no-license'
  | 'desktop-disabled'

export class CopilotPreferences extends React.Component<ICopilotPreferencesProps> {
  public render() {
    const accounts = this.getCopilotSettingsAccounts()

    if (accounts.length === 1) {
      return (
        <Flex
          className="dialog-content copilot-tab"
          vertical
          style={dialogStyles.body}
        >
          {this.renderUserSettings(accounts[0])}
        </Flex>
      )
    }

    if (accounts.length > 1) {
      return (
        <Flex
          className="dialog-content copilot-tab"
          vertical
          style={dialogStyles.body}
        >
          {this.renderAccountSnapshotCards(accounts)}
        </Flex>
      )
    }

    const accessState = this.getCopilotAccessState()

    return (
      <Flex
        className="dialog-content copilot-tab"
        vertical
        style={dialogStyles.body}
      >
        <div className="copilot-tab-content">
          <div className="copilot-access-state">
            {this.renderAccessState(accessState)}
          </div>
        </div>
      </Flex>
    )
  }

  private renderUserSettings(account: Account): React.JSX.Element {
    return (
      <CopilotUserSettings
        account={account}
        selectedCopilotModels={this.getSelectedCopilotModels(account)}
        copilotModels={this.getCopilotModels(account)}
        copilotQuotaSnapshots={this.getCopilotQuotaSnapshots(account)}
        byokProviders={this.props.byokProviders}
        showBYOKSettings={this.props.showBYOKSettings}
        alwaysUseCopilotForConflictResolution={
          this.props.alwaysUseCopilotForConflictResolution
        }
        onSelectedCopilotModelChanged={this.props.onSelectedCopilotModelChanged}
        onAlwaysUseCopilotForConflictResolutionChanged={
          this.props.onAlwaysUseCopilotForConflictResolutionChanged
        }
        onConfigureCustomProviders={this.props.onConfigureCustomProviders}
      />
    )
  }

  private renderAccountSnapshotCards(
    accounts: ReadonlyArray<Account>
  ): React.JSX.Element {
    const dotComAccounts = accounts.filter(isDotComAccount)
    const enterpriseAccounts = accounts.filter(isEnterpriseAccount)

    return (
      <div className="copilot-tab-content">
        <div className="copilot-settings-scroll">
          <div className="copilot-section copilot-account-snapshot-groups">
            {this.renderAccountSnapshotCardGroup('GitHub.com', dotComAccounts)}
            {this.renderAccountSnapshotCardGroup(
              'GitHub Enterprise',
              enterpriseAccounts
            )}
          </div>
        </div>
      </div>
    )
  }

  private renderAccountSnapshotCardGroup(
    heading: string,
    accounts: ReadonlyArray<Account>
  ): React.JSX.Element | null {
    if (accounts.length === 0) {
      return null
    }

    return (
      <div className="copilot-account-snapshot-card-group">
        <h2>{heading}</h2>
        <div className="copilot-account-snapshot-card-list">
          {accounts.map(account => (
            <SnapshotCard
              key={getCopilotAccountCacheKey(account)}
              account={account}
              snapshots={this.getCopilotQuotaSnapshots(account)}
              onConfigureModels={this.props.onConfigureModels}
            />
          ))}
        </div>
      </div>
    )
  }

  private getCopilotAccounts(): ReadonlyArray<Account> {
    return this.props.accounts.filter(account => !isGHES(account.endpoint))
  }

  private getCopilotSettingsAccounts(): ReadonlyArray<Account> {
    return this.getCopilotAccounts().filter(
      account =>
        account.isCopilotDesktopEnabled === true &&
        account.copilotLicenseType !== undefined &&
        account.copilotLicenseType !== CopilotLicenseTypeNoAccess
    )
  }

  private getCopilotModels(account: Account): ReadonlyArray<Model> | null {
    return (
      this.props.copilotModelsByAccount.get(
        getCopilotAccountCacheKey(account)
      ) ?? null
    )
  }

  private getSelectedCopilotModels(account: Account): CopilotModelSelections {
    return (
      this.props.selectedCopilotModelsByAccount.get(
        getCopilotAccountCacheKey(account)
      ) ?? {}
    )
  }

  private getCopilotQuotaSnapshots(
    account: Account
  ): CopilotQuotaSnapshots | null {
    return (
      this.props.copilotQuotaSnapshotsByAccount.get(
        getCopilotAccountCacheKey(account)
      ) ?? null
    )
  }

  private getCopilotAccessState(): CopilotAccessState {
    const accounts = this.getCopilotAccounts()

    if (accounts.length === 0) {
      return 'signed-out'
    }

    let hasCheckingAccount = false
    let hasNoAccessAccount = false
    let hasDesktopDisabledAccount = false

    for (const account of accounts) {
      if (
        account.copilotLicenseType === undefined ||
        account.isCopilotDesktopEnabled === undefined
      ) {
        hasCheckingAccount = true
      } else if (account.copilotLicenseType === CopilotLicenseTypeNoAccess) {
        hasNoAccessAccount = true
      } else if (account.isCopilotDesktopEnabled === false) {
        hasDesktopDisabledAccount = true
      }
    }

    if (hasCheckingAccount) {
      return 'checking'
    }

    if (hasDesktopDisabledAccount) {
      return 'desktop-disabled'
    }

    if (hasNoAccessAccount) {
      return 'no-license'
    }

    return 'checking'
  }

  private renderAccessState(
    accessState: CopilotAccessState
  ): React.JSX.Element {
    switch (accessState) {
      case 'signed-out':
        return this.renderAccessCallToAction(
          '请登录已获 Copilot 授权的账户，以配置 Copilot。',
          '登录',
          this.props.onSignIn,
          DialogPreferredFocusClassName
        )
      case 'checking':
        return <p>正在检查 Copilot 访问权限…</p>
      case 'no-license':
        return this.renderAccessCallToAction(
          '在 GitHub Desktop 中使用 Copilot 功能需要获得 GitHub Copilot 授权。',
          '查看 Copilot 套餐',
          this.props.onOpenCopilotPlans
        )
      case 'desktop-disabled':
        return this.renderAccessCallToAction(
          '你的账户已获 Copilot 授权。请在 Copilot 功能设置中启用“在 GitHub Desktop 中使用 Copilot”。',
          '打开 Copilot 功能设置',
          this.props.onOpenCopilotFeatureSettings
        )
    }
  }

  private renderAccessCallToAction(
    message: string,
    actionTitle: string,
    onAction: () => void,
    buttonClassName?: string
  ): React.JSX.Element {
    return (
      <div className="copilot-access-call-to-action">
        <div className="row-component call-to-action copilot-access-actions">
          <div className="copilot-access-message">{message}</div>
          <Button
            type="primary"
            className={classNames(
              'button-component action-button',
              buttonClassName
            )}
            onClick={onAction}
          >
            {actionTitle}
          </Button>
        </div>
      </div>
    )
  }
}

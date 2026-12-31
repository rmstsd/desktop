import { Flex, Radio } from 'antd'
import { dialogStyles } from '../lib/antd-theme'
import { controlAttributes } from '../lib/aria-types'

import * as React from 'react'

import { Account } from '../../models/account'
import { GitConfigUserForm } from '../lib/git-config-user-form'

import { assertNever } from '../../lib/fatal-error'
import memoizeOne from 'memoize-one'
import { IManagedCommitIdentity } from '../../lib/managed-commit-identity'

interface IGitConfigProps {
  readonly managedCommitIdentityEnabled?: boolean
  readonly managedCommitIdentity?: IManagedCommitIdentity
  readonly account: Account | null

  readonly gitConfigLocation: GitConfigLocation
  readonly name: string
  readonly email: string
  readonly globalName: string
  readonly globalEmail: string
  readonly isLoadingGitConfig: boolean

  readonly onGitConfigLocationChanged: (value: GitConfigLocation) => void
  readonly onNameChanged: (name: string) => void
  readonly onEmailChanged: (email: string) => void
}

export enum GitConfigLocation {
  Global = 'Global',
  Local = 'Local',
}

/** A view for creating or modifying the repository's gitignore file */
export class GitConfig extends React.Component<IGitConfigProps> {
  // To avoid recreating the accounts array on every render
  private getAccounts = memoizeOne((account: Account | null) =>
    account ? [account] : []
  )

  private renderConfigOptionLabel = (key: GitConfigLocation) => {
    switch (key) {
      case GitConfigLocation.Global:
        return '使用全局 Git 配置'
      case GitConfigLocation.Local:
        return '使用此仓库的本地 Git 配置'
      default:
        return assertNever(key, `Unknown git config location: ${key}`)
    }
  }

  public render() {
    const identity = this.props.managedCommitIdentity
    if (this.props.managedCommitIdentityEnabled) {
      return (
        <Flex className="dialog-content" vertical style={dialogStyles.body}>
          <h2>GitHub Desktop 负责管理此仓库的提交身份</h2>
          {identity === undefined ? (
            <p role="alert">请先登录此仓库关联的账户，以初始化提交身份。</p>
          ) : (
            <p>
              {identity.name} &lt;{identity.email}&gt;
            </p>
          )}
          <p className="settings-description">
            你可以在“{__DARWIN__ ? '设置' : '选项'}
            ”的“Git”选项卡中编辑此账户的提交身份。外部应用仍会使用此仓库现有的
            Git 配置。
          </p>
        </Flex>
      )
    }
    const configOptions = [GitConfigLocation.Global, GitConfigLocation.Local]
    const selectionOption =
      configOptions.find(o => o === this.props.gitConfigLocation) ??
      GitConfigLocation.Global

    return (
      <Flex className="dialog-content" vertical style={dialogStyles.body}>
        <div className="advanced-section repository-git-config-settings">
          <h2 id="git-config-heading">此仓库使用的 Git 配置</h2>
          <div className="row-component repository-git-config-options">
            <Radio.Group
              value={selectionOption}
              {...controlAttributes({ labelledby: 'git-config-heading' })}
              onChange={event =>
                this.props.onGitConfigLocationChanged(event.target.value)
              }
            >
              {configOptions.map(key => (
                <Radio
                  className="radio-button-component"
                  key={key}
                  value={key}
                  tabIndex={key === selectionOption ? 0 : -1}
                >
                  {this.renderConfigOptionLabel(key)}
                </Radio>
              ))}
            </Radio.Group>
          </div>
          <GitConfigUserForm
            email={
              this.props.gitConfigLocation === GitConfigLocation.Global
                ? this.props.globalEmail
                : this.props.email
            }
            name={
              this.props.gitConfigLocation === GitConfigLocation.Global
                ? this.props.globalName
                : this.props.name
            }
            accounts={this.getAccounts(this.props.account)}
            disabled={this.props.gitConfigLocation === GitConfigLocation.Global}
            onEmailChanged={this.props.onEmailChanged}
            onNameChanged={this.props.onNameChanged}
            isLoadingGitConfig={this.props.isLoadingGitConfig}
          />
        </div>
      </Flex>
    )
  }
}

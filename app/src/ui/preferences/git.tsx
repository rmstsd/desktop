import {
  Button,
  Checkbox,
  Flex,
  Form,
  Input,
  Radio,
  Select,
  Tabs,
  Typography,
} from 'antd'
import { dialogStyles, formStyles } from '../lib/antd-theme'
import { stop as errorIcon } from '../octicons/octicons.generated'
import { AriaLiveContainer } from '../accessibility/aria-live-container'

import { showEditMenu } from '../lib/edit-menu'

import { controlAttributes } from '../lib/aria-types'

import * as React from 'react'

import { RefNameTextBox } from '../lib/ref-name-text-box'

import {
  Account,
  getAccountKey,
  getFriendlyEndpoint,
  isSameAccount,
} from '../../models/account'
import {
  CommitIdentityMode,
  getManagedCommitEmailError,
  getManagedCommitNameError,
  ICommitIdentityEdit,
  IManagedCommitIdentity,
} from '../../lib/managed-commit-identity'
import classNames from 'classnames'

import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'

import { GitConfigUserForm } from '../lib/git-config-user-form'

import {
  shellFriendlyNames,
  SupportedHooksEnvShell,
} from '../../lib/hooks/config'

interface IGitProps {
  readonly commitIdentityMode: CommitIdentityMode
  readonly manageExternalApplications: boolean
  readonly onManageExternalApplicationsChanged: (enabled: boolean) => void
  readonly managedIdentities: ReadonlyArray<IManagedCommitIdentity>
  readonly onCommitIdentityModeChanged: (mode: CommitIdentityMode) => void
  readonly onManagedIdentityChanged: (edit: ICommitIdentityEdit) => void
  readonly name: string
  readonly email: string
  readonly defaultBranch: string
  readonly isLoadingGitConfig: boolean

  readonly accounts: ReadonlyArray<Account>

  readonly onNameChanged: (name: string) => void
  readonly onEmailChanged: (email: string) => void
  readonly onDefaultBranchChanged: (defaultBranch: string) => void

  readonly onEditGlobalGitConfig: () => void

  readonly selectedTabIndex?: number
  readonly onSelectedTabIndexChanged: (index: number) => void

  readonly onEnableGitHookEnvChanged: (enableGitHookEnv: boolean) => void
  readonly onCacheGitHookEnvChanged: (cacheGitHookEnv: boolean) => void
  readonly onSelectedShellChanged: (selectedShell: string) => void

  readonly enableGitHookEnv: boolean
  readonly cacheGitHookEnv: boolean
  readonly selectedShell: string
}

const windowsShells: ReadonlyArray<SupportedHooksEnvShell> = [
  'git-bash',
  'pwsh',
  'powershell',
  'cmd',
]

interface IGitState {
  /** The account key of the single identity row being edited, if any. */
  readonly expandedIdentityKey: string | null
  readonly isGitIdentityExpanded: boolean
}

export class Git extends React.Component<IGitProps, IGitState> {
  public constructor(props: IGitProps) {
    super(props)
    this.state = { expandedIdentityKey: null, isGitIdentityExpanded: false }
  }

  private get selectedTabIndex() {
    return this.props.selectedTabIndex ?? 0
  }

  private onTabClicked = (index: number) => {
    this.props.onSelectedTabIndexChanged?.(index)
  }

  private renderHooksSettings() {
    return (
      <>
        <Checkbox
          className="checkbox-component"
          checked={this.props.enableGitHookEnv}
          {...controlAttributes({ describedby: 'git-hooks-env-description' })}
          onChange={event =>
            this.props.onEnableGitHookEnvChanged(event.target.checked)
          }
        >
          从 Shell 加载 Git 钩子所需的环境变量
        </Checkbox>
        <p id="git-hooks-env-description" className="settings-description">
          启用后，GitHub Desktop 会在执行 Git 钩子时尝试从 Shell
          加载环境变量。如果钩子依赖 Shell 配置文件中的环境变量，例如 nvm、rbenv
          或 asdf 等版本管理工具设置的变量，可以启用此选项。
        </p>

        {this.props.enableGitHookEnv && __WIN32__ && (
          <Form.Item
            layout="vertical"
            htmlFor="selected-shell-select"
            label="加载环境变量时使用的 Shell"
            style={formStyles.item}
          >
            <Select
              className="select-component git-hook-shell-select"
              size="small"
              style={{ minWidth: '10em' }}
              value={this.props.selectedShell}
              onChange={this.props.onSelectedShellChanged}
              options={windowsShells.map(shell => ({
                value: shell,
                label: shellFriendlyNames[shell],
              }))}
              id="selected-shell-select"
            />
          </Form.Item>
        )}

        {this.props.enableGitHookEnv && (
          <>
            <Checkbox
              className="checkbox-component"
              checked={this.props.cacheGitHookEnv}
              {...controlAttributes({
                describedby: 'git-hooks-cache-description',
              })}
              onChange={event =>
                this.props.onCacheGitHookEnvChanged(event.target.checked)
              }
            >
              缓存 Git 钩子的环境变量
            </Checkbox>

            <div
              id="git-hooks-cache-description"
              className="settings-description git-hooks-cache-hint"
            >
              缓存环境变量可以提高性能。如果钩子依赖经常变化的环境变量，请关闭此选项。
            </div>
          </>
        )}
      </>
    )
  }

  public render() {
    return (
      <Flex
        className="dialog-content git-preferences"
        vertical
        style={dialogStyles.body}
      >
        <Tabs
          className="tabbed-content desktop-tabs git-preferences-tabs"
          size="small"
          activeKey={String(this.selectedTabIndex)}
          onChange={key => this.onTabClicked(Number(key))}
          items={[
            { key: '0', label: '作者' },
            { key: '1', label: '默认分支' },
            { key: '2', label: '钩子' },
          ]}
        />
        <div className="git-preferences-content">{this.renderCurrentTab()}</div>
      </Flex>
    )
  }

  private renderCurrentTab() {
    if (this.selectedTabIndex === 0) {
      return this.renderGitConfigAuthorInfo()
    } else if (this.selectedTabIndex === 1) {
      return this.renderDefaultBranchSetting()
    } else if (this.selectedTabIndex === 2) {
      return this.renderHooksSettings()
    }

    return null
  }

  private renderGitConfigAuthorInfo() {
    return (
      <>
        <h2 id="commit-identity-management">提交时使用的姓名和邮箱</h2>
        <Radio.Group
          className="commit-identity-mode"
          value={this.props.commitIdentityMode}
          {...controlAttributes({ labelledby: 'commit-identity-management' })}
          onChange={event =>
            this.props.onCommitIdentityModeChanged(event.target.value)
          }
        >
          {(['git', 'desktop'] as const).map(key => (
            <Radio
              className="radio-button-component"
              key={key}
              value={key}
              tabIndex={key === this.props.commitIdentityMode ? 0 : -1}
            >
              {this.renderIdentityModeLabel(key)}
              {this.renderIdentityModeDescription(key) && (
                <Typography.Text
                  type="secondary"
                  className="radio-button-description"
                >
                  {this.renderIdentityModeDescription(key)}
                </Typography.Text>
              )}
            </Radio>
          ))}
        </Radio.Group>
        {this.props.commitIdentityMode === 'desktop'
          ? this.renderManagedIdentities()
          : this.renderGitIdentity()}
      </>
    )
  }

  private renderIdentityModeLabel = (mode: CommitIdentityMode) =>
    mode === 'git' ? '使用 Git 配置' : '为每个账户单独设置提交身份'

  private renderIdentityModeDescription = (mode: CommitIdentityMode) =>
    mode === 'git'
      ? '提交时使用 Git 配置中的姓名和邮箱，优先使用仓库的本地配置。这里的更改会更新全局 Git 配置，其他应用也会使用该配置。'
      : '提交时使用仓库关联账户的提交身份。未关联账户的仓库仍使用 Git 配置。'

  private renderManagedIdentities() {
    return (
      <>
        <Checkbox
          className="checkbox-component"
          checked={this.props.manageExternalApplications}
          {...controlAttributes({
            describedby: 'external-authorship-description',
          })}
          onChange={event =>
            this.props.onManageExternalApplicationsChanged(event.target.checked)
          }
        >
          为外部应用管理提交身份
        </Checkbox>
        <p
          id="external-authorship-description"
          className="settings-description"
        >
          对于 GitHub Desktop 管理的仓库及其关联工作树，Git
          将默认使用这些提交身份。仓库的本地 Git 配置仍然优先。关闭后，只有
          GitHub Desktop 会使用这些提交身份。
        </p>
        {this.props.managedIdentities.length === 0 ? (
          <p>请先登录账户，再设置该账户的提交身份。</p>
        ) : (
          <ul
            className="managed-identity-list"
            aria-labelledby="commit-identity-management"
          >
            {this.props.managedIdentities.map((identity, index) => {
              const key = getAccountKey(identity)
              return (
                <ManagedIdentityRow
                  key={key}
                  id={`managed-identity-${index}`}
                  identity={identity}
                  signedOut={
                    !this.props.accounts.some(a => isSameAccount(a, identity))
                  }
                  expanded={this.state.expandedIdentityKey === key}
                  onToggleExpanded={this.onToggleIdentityExpanded}
                  onChanged={this.props.onManagedIdentityChanged}
                />
              )
            })}
          </ul>
        )}
      </>
    )
  }

  private onToggleIdentityExpanded = (identity: IManagedCommitIdentity) => {
    const key = getAccountKey(identity)
    this.setState(state => ({
      expandedIdentityKey: state.expandedIdentityKey === key ? null : key,
    }))
  }

  private renderGitIdentity() {
    const expanded = this.state.isGitIdentityExpanded
    return (
      <div className="managed-identity-list">
        <div className={classNames('managed-identity', { expanded })}>
          <div className="managed-identity-summary">
            <div className="managed-identity-details">
              {this.props.isLoadingGitConfig ? (
                <div className="managed-identity-primary">
                  正在加载 Git 配置…
                </div>
              ) : (
                <IdentityNameAndEmail
                  name={this.props.name}
                  email={this.props.email}
                />
              )}
              <div
                className="managed-identity-account"
                id="git-identity-description"
              >
                全局 Git 配置
              </div>
            </div>
            <Button
              size="small"
              className="button-component small-button"
              disabled={this.props.isLoadingGitConfig}
              onClick={this.onToggleGitIdentityExpanded}
              {...controlAttributes({
                expanded: expanded,
                controls: expanded ? 'git-identity-editor' : undefined,
                label: expanded
                  ? '完成编辑全局 Git 提交身份'
                  : '编辑全局 Git 提交身份',
              })}
            >
              {expanded ? '完成' : '编辑'}
            </Button>
          </div>
          {expanded && (
            <div
              id="git-identity-editor"
              className="managed-identity-editor"
              role="group"
              aria-labelledby="git-identity-description"
            >
              <GitConfigUserForm
                email={this.props.email}
                name={this.props.name}
                isLoadingGitConfig={this.props.isLoadingGitConfig}
                accounts={this.props.accounts}
                onEmailChanged={this.props.onEmailChanged}
                onNameChanged={this.props.onNameChanged}
              />
              {this.renderEditGlobalGitConfigInfo()}
            </div>
          )}
        </div>
      </div>
    )
  }

  private onToggleGitIdentityExpanded = () => {
    this.setState(state => ({
      isGitIdentityExpanded: !state.isGitIdentityExpanded,
    }))
  }

  private renderDefaultBranchSetting() {
    return (
      <div className="default-branch-component">
        <h2 id="default-branch-heading">新建仓库的默认分支名称</h2>

        <RefNameTextBox
          initialValue={this.props.defaultBranch}
          onValueChange={this.props.onDefaultBranchChanged}
          ariaLabelledBy="default-branch-heading"
          ariaDescribedBy="default-branch-description"
          warningMessageVerb="保存"
        />

        <p id="default-branch-description" className="settings-description">
          GitHub 的默认分支名称是 <em>main</em>
          。你可以根据工作流程更改这个名称。如果集成工具仍要求使用原来的默认分支名称，也可以改为{' '}
          <em>master</em>。
        </p>

        {this.renderEditGlobalGitConfigInfo()}
      </div>
    )
  }

  private renderEditGlobalGitConfigInfo() {
    return (
      <p className="settings-description">
        这些设置会修改你的
        <Button
          type="text"
          className="link-button-component"
          onClick={this.props.onEditGlobalGitConfig}
        >
          全局 Git 配置文件
        </Button>
        。
      </p>
    )
  }
}

interface IManagedIdentityRowProps {
  readonly id: string
  readonly identity: IManagedCommitIdentity
  readonly signedOut: boolean
  readonly expanded: boolean
  readonly onToggleExpanded: (identity: IManagedCommitIdentity) => void
  readonly onChanged: (edit: ICommitIdentityEdit) => void
}

function ManagedIdentityRow({
  id,
  identity,
  signedOut,
  expanded,
  onToggleExpanded,
  onChanged,
}: IManagedIdentityRowProps) {
  const { endpoint, login, name, email } = identity
  const host = getFriendlyEndpoint(endpoint)
  const nameError = getManagedCommitNameError(name)
  const emailError = getManagedCommitEmailError(email)
  const invalid = nameError !== undefined || emailError !== undefined
  const editorId = `${id}-editor`
  const accountId = `${id}-account`

  const onNameChanged = React.useCallback(
    (name: string) => onChanged({ endpoint, login, name }),
    [endpoint, login, onChanged]
  )
  const onEmailChanged = React.useCallback(
    (email: string) => onChanged({ endpoint, login, email }),
    [endpoint, login, onChanged]
  )
  const onToggle = React.useCallback(
    () => onToggleExpanded(identity),
    [identity, onToggleExpanded]
  )

  return (
    <li
      className={classNames('managed-identity', {
        expanded,
        invalid: invalid && !expanded,
      })}
    >
      <div className="managed-identity-summary">
        <div className="managed-identity-details">
          <IdentityNameAndEmail name={name} email={email} />
          <div className="managed-identity-account" id={accountId}>
            <span className="managed-identity-login">@{login}</span>
            <span className="managed-identity-host">{host}</span>
            {signedOut && (
              <span className="managed-identity-signed-out">已退出登录</span>
            )}
          </div>
          {invalid && !expanded && (
            <div className="managed-identity-attention">
              <Octicon symbol={octicons.stop} />
              请输入有效的姓名和邮箱
            </div>
          )}
        </div>
        <Button
          size="small"
          className="button-component small-button"
          onClick={onToggle}
          {...controlAttributes({
            expanded: expanded,
            controls: expanded ? editorId : undefined,
            label: `${
              expanded ? '完成编辑' : '编辑'
            } ${host} 上 @${login} 的提交身份`,
          })}
        >
          {expanded ? '完成' : '编辑'}
        </Button>
      </div>
      {expanded && (
        <div
          id={editorId}
          className="managed-identity-editor"
          role="group"
          aria-labelledby={accountId}
        >
          <ManagedIdentityField
            id={`${id}-name`}
            label="姓名"
            value={name}
            overridden={identity.nameOverridden}
            error={nameError}
            autoFocus
            onValueChanged={onNameChanged}
          />
          <ManagedIdentityField
            id={`${id}-email`}
            label="邮箱"
            value={email}
            overridden={identity.emailOverridden}
            error={emailError}
            autoFocus={false}
            onValueChanged={onEmailChanged}
          />
        </div>
      )}
    </li>
  )
}

function IdentityNameAndEmail({
  name,
  email,
}: Pick<IManagedCommitIdentity, 'name' | 'email'>) {
  return (
    <div className="managed-identity-primary">
      <Typography.Text
        className={classNames('managed-identity-name', {
          missing: name.trim().length === 0,
        })}
        ellipsis={{
          tooltip: {
            title: (
              <div className="tooltip-content git-identity-name-tooltip">
                {name}
              </div>
            ),
            mouseEnterDelay: 0.4,
          },
        }}
        style={{ minWidth: 0, color: 'inherit' }}
      >
        {name.trim().length > 0 ? name : '未设置姓名'}
      </Typography.Text>
      <Typography.Text
        className={classNames('managed-identity-email', {
          missing: email.trim().length === 0,
        })}
        ellipsis={{
          tooltip: {
            title: (
              <div className="tooltip-content git-identity-email-tooltip">
                {email}
              </div>
            ),
            mouseEnterDelay: 0.4,
          },
        }}
        style={{ minWidth: 0, color: 'inherit' }}
      >
        {email.trim().length > 0 ? email : '未设置邮箱'}
      </Typography.Text>
    </div>
  )
}

interface IManagedIdentityFieldProps {
  readonly id: string
  readonly label: string
  readonly value: string
  readonly overridden: boolean
  readonly error: string | undefined
  readonly autoFocus: boolean
  readonly onValueChanged: (value: string) => void
}

function ManagedIdentityField({
  id,
  label,
  value,
  overridden,
  error,
  autoFocus,
  onValueChanged,
}: IManagedIdentityFieldProps) {
  const descriptionId = `${id}-description`
  return (
    <div className="managed-identity-field">
      <Form.Item
        layout="vertical"
        label={label}
        htmlFor={`${id}-input`}
        style={formStyles.item}
      >
        <Input
          autoFocus={autoFocus}
          spellCheck={false}
          onContextMenu={showEditMenu}
          value={value}
          onChange={event => onValueChanged(event.currentTarget.value)}
          id={`${id}-input`}
        />
      </Form.Item>
      {error !== undefined ? (
        <>
          {' '}
          <Typography.Text
            type="secondary"
            id={descriptionId}
            className="input-description input-description-error"
          >
            <Octicon symbol={errorIcon} />
            <span className="input-description-content">{error}</span>
          </Typography.Text>
          <AriaLiveContainer message={error} trackedUserInput={value} />
        </>
      ) : (
        <Typography.Text
          type="secondary"
          id={descriptionId}
          className="input-description input-description-caption"
        >
          <span className="input-description-content">
            {overridden ? '自定义' : '来自个人资料'}
          </span>
        </Typography.Text>
      )}
    </div>
  )
}

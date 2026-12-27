import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { x as closeIcon } from '../octicons/octicons.generated'

import { Tabs } from '../lib/antd-ui/tabs'
import { Alert } from '../lib/antd-ui/alert'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button } from '../lib/antd-ui/button'
import { Modal } from '../lib/antd-ui/modal'
import { Surface } from '../lib/antd-ui/surface'
import * as React from 'react'
import { Account, isDotComAccount, isSameAccount } from '../../models/account'
import { PreferencesTab } from '../../models/preferences'
import { Dispatcher } from '../dispatcher'

import { Accounts } from './accounts'
import { Advanced } from './advanced'
import { Git } from './git'
import { assertNever } from '../../lib/fatal-error'

import {
  getGlobalConfigValue,
  setGlobalConfigValue,
} from '../../lib/git/config'
import { lookupPreferredEmail } from '../../lib/email'
import { Shell, getAvailableShells } from '../../lib/shells'
import { getAvailableEditors } from '../../lib/editors/lookup'
import {
  gitAuthorNameIsValid,
  InvalidGitAuthorNameMessage,
} from '../lib/identifier-rules'
import { Appearance } from './appearance'

import { Integrations } from './integrations'
import {
  UncommittedChangesStrategy,
  defaultUncommittedChangesStrategy,
} from '../../models/uncommitted-changes-strategy'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'
import {
  isConfigFileLockError,
  parseConfigLockFilePathFromError,
} from '../../lib/git'
import { ConfigLockFileExists } from '../lib/config-lock-file-exists'
import {
  setDefaultBranch,
  getDefaultBranch,
} from '../../lib/helpers/default-branch'
import { Prompts } from './prompts'
import { Repository } from '../../models/repository'
import { Notifications } from './notifications'
import { Accessibility } from './accessibility'
import {
  ICustomIntegration,
  TargetPathArgument,
  isValidCustomIntegration,
} from '../../lib/custom-integration'
import {
  defaultGitHookEnvShell,
  defaultHooksEnvEnabledValue,
  getCacheHooksEnv,
  getGitHookEnvShell,
  getHooksEnvEnabled,
  setCacheHooksEnv,
  setGitHookEnvShell,
  setHooksEnvEnabled,
} from '../../lib/hooks/config'
import {
  DateFormat,
  TimeFormat,
  INumberFormat,
  getPreferAbsoluteDates,
  getDateFormatPreference,
  getTimeFormatPreference,
  getNumberFormatPreference,
  setDateFormatPreference,
  setTimeFormatPreference,
  setNumberFormatPreference,
} from '../../models/formatting-preferences'
import {
  CommitIdentityMode,
  ICommitIdentityEdit,
  ICommitIdentitySettings,
  isValidManagedCommitIdentity,
} from '../../lib/managed-commit-identity'

interface IPreferencesProps {
  readonly commitIdentitySettings: ICommitIdentitySettings
  readonly dispatcher: Dispatcher
  readonly accounts: ReadonlyArray<Account>
  readonly repository: Repository | null
  readonly onDismissed: () => void
  readonly useWindowsOpenSSH: boolean
  readonly showCommitLengthWarning: boolean
  readonly notificationsEnabled: boolean
  readonly optOutOfUsageTracking: boolean
  readonly useExternalCredentialHelper: boolean
  readonly initialSelectedTab?: PreferencesTab
  readonly confirmRepositoryRemoval: boolean
  readonly confirmDiscardChanges: boolean
  readonly confirmDiscardChangesPermanently: boolean
  readonly confirmDiscardStash: boolean
  readonly confirmCheckoutCommit: boolean
  readonly confirmForcePush: boolean
  readonly confirmUndoCommit: boolean
  readonly askForConfirmationOnCommitFilteredChanges: boolean
  readonly confirmWorktreeRemoval: boolean
  readonly uncommittedChangesStrategy: UncommittedChangesStrategy
  readonly selectedExternalEditor: string | null
  readonly selectedShell: Shell
  readonly selectedTabSize: number
  readonly alwaysShowWorktreeList: boolean
  readonly useCustomEditor: boolean
  readonly customEditor: ICustomIntegration | null
  readonly useCustomShell: boolean
  readonly customShell: ICustomIntegration | null
  readonly repositoryIndicatorsEnabled: boolean
  readonly onEditGlobalGitConfig: () => void
  readonly underlineLinks: boolean
  readonly showDiffCheckMarks: boolean
}

interface IPreferencesState {
  readonly commitIdentityMode: CommitIdentityMode
  readonly manageExternalApplications: boolean
  readonly commitIdentityEdits: ReadonlyArray<ICommitIdentityEdit>
  readonly selectedIndex: PreferencesTab
  readonly committerName: string
  readonly committerEmail: string
  readonly defaultBranch: string
  readonly initialCommitterName: string | null
  readonly initialCommitterEmail: string | null
  readonly initialDefaultBranch: string | null
  readonly disallowedCharactersMessage: string | null
  readonly useWindowsOpenSSH: boolean
  readonly showCommitLengthWarning: boolean
  readonly notificationsEnabled: boolean
  readonly optOutOfUsageTracking: boolean
  readonly useExternalCredentialHelper: boolean
  readonly confirmRepositoryRemoval: boolean
  readonly confirmDiscardChanges: boolean
  readonly confirmDiscardChangesPermanently: boolean
  readonly confirmDiscardStash: boolean
  readonly confirmCheckoutCommit: boolean
  readonly confirmForcePush: boolean
  readonly confirmUndoCommit: boolean
  readonly askForConfirmationOnCommitFilteredChanges: boolean
  readonly confirmWorktreeRemoval: boolean
  readonly uncommittedChangesStrategy: UncommittedChangesStrategy
  readonly availableEditors: ReadonlyArray<string>
  readonly useCustomEditor: boolean
  readonly customEditor: ICustomIntegration
  readonly useCustomShell: boolean
  readonly customShell: ICustomIntegration
  readonly selectedExternalEditor: string | null
  readonly availableShells: ReadonlyArray<Shell>
  readonly selectedShell: Shell

  /**
   * If unable to save Git configuration values (name, email)
   * due to an existing configuration lock file this property
   * will contain the (fully qualified) path to said lock file
   * such that an error may be presented and the user given a
   * choice to delete the lock file.
   */
  readonly existingLockFilePath?: string
  readonly repositoryIndicatorsEnabled: boolean

  readonly initiallySelectedTabSize: number
  readonly alwaysShowWorktreeList: boolean

  readonly isLoadingGitConfig: boolean

  readonly underlineLinks: boolean

  readonly showDiffCheckMarks: boolean

  readonly selectedGitTabIndex?: number
  readonly enableGitHookEnv: boolean | undefined
  readonly cacheGitHookEnv: boolean | undefined
  readonly selectedGitHookEnvShell: string | undefined
  // Whether the preferences related to Git hooks environment have been changed
  readonly hooksPreferencesDirty: boolean

  readonly selectedDateFormat?: DateFormat
  readonly selectedTimeFormat?: TimeFormat
  readonly selectedNumberFormat?: INumberFormat
  readonly preferAbsoluteDates?: boolean
}

/**
 * Default custom integration values to coalesce with. We can't make up a path
 * nor a bundle ID, but we can at least provide a default argument.
 */
const DefaultCustomIntegration: ICustomIntegration = {
  path: '',
  bundleID: undefined,
  arguments: TargetPathArgument,
}

/** The app-level preferences component. */
export class Preferences extends React.Component<
  IPreferencesProps,
  IPreferencesState
> {
  public constructor(props: IPreferencesProps) {
    super(props)

    this.state = {
      commitIdentityMode: props.commitIdentitySettings.mode,
      manageExternalApplications:
        props.commitIdentitySettings.manageExternalApplications ?? false,
      commitIdentityEdits: [],
      selectedIndex: this.props.initialSelectedTab ?? PreferencesTab.Accounts,
      committerName: '',
      committerEmail: '',
      defaultBranch: '',
      initialCommitterName: null,
      initialCommitterEmail: null,
      initialDefaultBranch: null,
      disallowedCharactersMessage: null,
      availableEditors: [],
      useCustomEditor: this.props.useCustomEditor,
      customEditor: this.props.customEditor ?? DefaultCustomIntegration,
      useCustomShell: this.props.useCustomShell,
      customShell: this.props.customShell ?? DefaultCustomIntegration,
      useWindowsOpenSSH: false,
      showCommitLengthWarning: false,
      notificationsEnabled: true,
      optOutOfUsageTracking: false,
      useExternalCredentialHelper: false,
      confirmRepositoryRemoval: false,
      confirmDiscardChanges: false,
      confirmDiscardChangesPermanently: false,
      confirmDiscardStash: false,
      confirmCheckoutCommit: false,
      confirmForcePush: false,
      confirmUndoCommit: false,
      askForConfirmationOnCommitFilteredChanges: false,
      confirmWorktreeRemoval: true,
      uncommittedChangesStrategy: defaultUncommittedChangesStrategy,
      selectedExternalEditor: this.props.selectedExternalEditor,
      availableShells: [],
      selectedShell: this.props.selectedShell,
      repositoryIndicatorsEnabled: this.props.repositoryIndicatorsEnabled,
      initiallySelectedTabSize: this.props.selectedTabSize,
      alwaysShowWorktreeList: this.props.alwaysShowWorktreeList,
      isLoadingGitConfig: true,
      underlineLinks: this.props.underlineLinks,
      showDiffCheckMarks: this.props.showDiffCheckMarks,
      enableGitHookEnv: getHooksEnvEnabled(),
      cacheGitHookEnv: getCacheHooksEnv(),
      selectedGitHookEnvShell: getGitHookEnvShell(),
      hooksPreferencesDirty: false,
      selectedDateFormat: getDateFormatPreference(),
      selectedTimeFormat: getTimeFormatPreference(),
      selectedNumberFormat: getNumberFormatPreference(),
      preferAbsoluteDates: getPreferAbsoluteDates(),
    }
  }

  public async componentWillMount() {
    const initialCommitterName = await getGlobalConfigValue('user.name')
    const initialCommitterEmail = await getGlobalConfigValue('user.email')
    const initialDefaultBranch = await getDefaultBranch()

    let committerName = initialCommitterName
    let committerEmail = initialCommitterEmail

    if (!committerName || !committerEmail) {
      const { accounts } = this.props
      const account = accounts.find(isDotComAccount) ?? accounts.at(0)

      if (account) {
        if (!committerName) {
          committerName = account.login
        }

        if (!committerEmail) {
          committerEmail = lookupPreferredEmail(account)
        }
      }
    }

    committerName = committerName || ''
    committerEmail = committerEmail || ''

    const [editors, shells] = await Promise.all([
      getAvailableEditors(),
      getAvailableShells(),
    ])

    const availableEditors = editors.map(e => e.editor) ?? null
    const availableShells = shells.map(e => e.shell) ?? null

    this.setState({
      committerName,
      committerEmail,
      defaultBranch: initialDefaultBranch,
      initialCommitterName,
      initialCommitterEmail,
      initialDefaultBranch,
      useWindowsOpenSSH: this.props.useWindowsOpenSSH,
      showCommitLengthWarning: this.props.showCommitLengthWarning,
      notificationsEnabled: this.props.notificationsEnabled,
      optOutOfUsageTracking: this.props.optOutOfUsageTracking,
      useExternalCredentialHelper: this.props.useExternalCredentialHelper,
      confirmRepositoryRemoval: this.props.confirmRepositoryRemoval,
      confirmDiscardChanges: this.props.confirmDiscardChanges,
      confirmDiscardChangesPermanently:
        this.props.confirmDiscardChangesPermanently,
      confirmDiscardStash: this.props.confirmDiscardStash,
      confirmCheckoutCommit: this.props.confirmCheckoutCommit,
      confirmForcePush: this.props.confirmForcePush,
      confirmUndoCommit: this.props.confirmUndoCommit,
      askForConfirmationOnCommitFilteredChanges:
        this.props.askForConfirmationOnCommitFilteredChanges,
      confirmWorktreeRemoval: this.props.confirmWorktreeRemoval,
      uncommittedChangesStrategy: this.props.uncommittedChangesStrategy,
      availableShells,
      availableEditors,
      useCustomEditor: this.props.useCustomEditor,
      customEditor: this.props.customEditor ?? DefaultCustomIntegration,
      useCustomShell: this.props.useCustomShell,
      customShell: this.props.customShell ?? DefaultCustomIntegration,
      isLoadingGitConfig: false,
    })
  }

  private onCancel = () => {
    if (this.state.initiallySelectedTabSize !== this.props.selectedTabSize) {
      this.onSelectedTabSizeChanged(this.state.initiallySelectedTabSize)
    }

    this.props.onDismissed()
  }

  public render() {
    return (
      <ModalHost
        id="preferences"
        onDismissed={this.onCancel}
        onSubmit={this.onSave}
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                设置
              </Modal.Heading>
              <Button
                variant="ghost"
                size="sm"
                className="close"
                onPress={dismiss}
              >
                <span className="sr-only">关闭</span>
                <Octicon symbol={closeIcon} />
              </Button>
            </Modal.Header>
            <Form onSubmit={submit} onReset={dismiss}>
              <Fieldset>
                {this.renderDisallowedCharactersError()}
                <Surface className="preferences-container">
                  <Tabs
                    className="desktop-tabs"
                    orientation="vertical"
                    selectedKey={this.state.selectedIndex}
                    onSelectionChange={key => this.onTabClicked(Number(key))}
                  >
                    <Tabs.List className="tab-bar vertical">
                      <Tabs.Tab id={0} className="tab-bar-item">
                        <span id={this.getTabId(PreferencesTab.Accounts)}>
                          <Octicon className="icon" symbol={octicons.home} />
                          账户
                        </span>
                      </Tabs.Tab>
                      <Tabs.Tab id={1} className="tab-bar-item">
                        <span id={this.getTabId(PreferencesTab.Integrations)}>
                          <Octicon className="icon" symbol={octicons.person} />
                          集成
                        </span>
                      </Tabs.Tab>
                      <Tabs.Tab id={2} className="tab-bar-item">
                        <span id={this.getTabId(PreferencesTab.Git)}>
                          <Octicon
                            className="icon"
                            symbol={octicons.gitCommit}
                          />
                          Git
                        </span>
                      </Tabs.Tab>
                      <Tabs.Tab id={3} className="tab-bar-item">
                        <span id={this.getTabId(PreferencesTab.Appearance)}>
                          <Octicon
                            className="icon"
                            symbol={octicons.paintbrush}
                          />
                          外观
                        </span>
                      </Tabs.Tab>
                      <Tabs.Tab id={4} className="tab-bar-item">
                        <span id={this.getTabId(PreferencesTab.Notifications)}>
                          <Octicon className="icon" symbol={octicons.bell} />
                          通知
                        </span>
                      </Tabs.Tab>
                      <Tabs.Tab id={5} className="tab-bar-item">
                        <span id={this.getTabId(PreferencesTab.Prompts)}>
                          <Octicon
                            className="icon"
                            symbol={octicons.question}
                          />
                          提示
                        </span>
                      </Tabs.Tab>
                      <Tabs.Tab id={6} className="tab-bar-item">
                        <span id={this.getTabId(PreferencesTab.Advanced)}>
                          <Octicon className="icon" symbol={octicons.gear} />
                          高级
                        </span>
                      </Tabs.Tab>
                      <Tabs.Tab id={7} className="tab-bar-item">
                        <span id={this.getTabId(PreferencesTab.Accessibility)}>
                          <Octicon
                            className="icon"
                            symbol={octicons.accessibility}
                          />
                          辅助功能
                        </span>
                      </Tabs.Tab>
                    </Tabs.List>
                  </Tabs>

                  {this.renderActiveTab()}
                </Surface>
                {this.renderFooter()}
              </Fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private getTabId = (tab: PreferencesTab) => {
    let suffix
    switch (tab) {
      case PreferencesTab.Accounts:
        suffix = 'accounts'
        break
      case PreferencesTab.Integrations:
        suffix = 'integrations'
        break
      case PreferencesTab.Git:
        suffix = 'git'
        break
      case PreferencesTab.Appearance:
        suffix = 'appearance'
        break
      case PreferencesTab.Notifications:
        suffix = 'notifications'
        break
      case PreferencesTab.Prompts:
        suffix = 'prompts'
        break
      case PreferencesTab.Advanced:
        suffix = 'advanced'
        break
      case PreferencesTab.Accessibility:
        suffix = 'accessibility'
        break
      default:
        return assertNever(tab, `Unknown tab type: ${tab}`)
    }

    return `preferences-tab-${suffix}`
  }

  private onDotComSignIn = () => {
    this.props.onDismissed()
    this.props.dispatcher.showAccountSettingsSignIn('dotcom')
  }

  private onEnterpriseSignIn = () => {
    this.props.onDismissed()
    this.props.dispatcher.showAccountSettingsSignIn('enterprise')
  }

  private onManageRepositories = (account: Account) => {
    this.props.dispatcher.showManageAccountRepositories(account)
  }

  private onLogout = (account: Account) => {
    this.props.dispatcher.removeAccount(account)
  }

  private renderDisallowedCharactersError() {
    const message = this.state.disallowedCharactersMessage
    if (message != null) {
      return (
        <Alert
          status="danger"
          className="dialog-banner dialog-error"
          role="alert"
        >
          <Octicon symbol={octicons.stop} />
          <Alert.Content>{message}</Alert.Content>
        </Alert>
      )
    } else {
      return null
    }
  }

  private onSelectedGitTabIndexChanged = (index: number) => {
    this.setState({ selectedGitTabIndex: index })
  }

  private onEnableGitHookEnvChanged = (enableGitHookEnv: boolean) => {
    this.setState({ enableGitHookEnv, hooksPreferencesDirty: true })
  }

  private onCacheGitHookEnvChanged = (cacheGitHookEnv: boolean) => {
    this.setState({ cacheGitHookEnv, hooksPreferencesDirty: true })
  }

  private onSelectedGitHookEnvShellChanged = (selectedShell: string) => {
    this.setState({
      selectedGitHookEnvShell: selectedShell,
      hooksPreferencesDirty: true,
    })
  }

  private renderActiveTab() {
    const index = this.state.selectedIndex
    let View
    switch (index) {
      case PreferencesTab.Accounts:
        View = (
          <Accounts
            accounts={this.props.accounts}
            onDotComSignIn={this.onDotComSignIn}
            onEnterpriseSignIn={this.onEnterpriseSignIn}
            onLogout={this.onLogout}
            onManageRepositories={this.onManageRepositories}
          />
        )
        break
      case PreferencesTab.Integrations: {
        View = (
          <Integrations
            availableEditors={this.state.availableEditors}
            selectedExternalEditor={this.state.selectedExternalEditor}
            onSelectedEditorChanged={this.onSelectedEditorChanged}
            availableShells={this.state.availableShells}
            selectedShell={this.state.selectedShell}
            useCustomEditor={this.state.useCustomEditor}
            customEditor={this.state.customEditor}
            useCustomShell={this.state.useCustomShell}
            customShell={this.state.customShell}
            onSelectedShellChanged={this.onSelectedShellChanged}
            onUseCustomEditorChanged={this.onUseCustomEditorChanged}
            onCustomEditorChanged={this.onCustomEditorChanged}
            onUseCustomShellChanged={this.onUseCustomShellChanged}
            onCustomShellChanged={this.onCustomShellChanged}
          />
        )
        break
      }
      case PreferencesTab.Git: {
        const { existingLockFilePath } = this.state
        const error =
          existingLockFilePath !== undefined ? (
            <Alert
              status="danger"
              className="dialog-banner dialog-error"
              role="alert"
            >
              <Octicon symbol={octicons.stop} />
              <Alert.Content>
                <ConfigLockFileExists
                  lockFilePath={existingLockFilePath}
                  onLockFileDeleted={this.onLockFileDeleted}
                  onError={this.onLockFileDeleteError}
                />
              </Alert.Content>
            </Alert>
          ) : null

        View = (
          <>
            {error}
            <Git
              commitIdentityMode={this.state.commitIdentityMode}
              manageExternalApplications={this.state.manageExternalApplications}
              onManageExternalApplicationsChanged={
                this.onManageExternalApplicationsChanged
              }
              managedIdentities={this.getManagedIdentities()}
              onCommitIdentityModeChanged={this.onCommitIdentityModeChanged}
              onManagedIdentityChanged={this.onManagedIdentityChanged}
              name={this.state.committerName}
              email={this.state.committerEmail}
              accounts={this.props.accounts}
              defaultBranch={this.state.defaultBranch}
              onNameChanged={this.onCommitterNameChanged}
              onEmailChanged={this.onCommitterEmailChanged}
              onDefaultBranchChanged={this.onDefaultBranchChanged}
              isLoadingGitConfig={this.state.isLoadingGitConfig}
              onEditGlobalGitConfig={this.props.onEditGlobalGitConfig}
              selectedTabIndex={this.state.selectedGitTabIndex}
              onSelectedTabIndexChanged={this.onSelectedGitTabIndexChanged}
              onEnableGitHookEnvChanged={this.onEnableGitHookEnvChanged}
              onCacheGitHookEnvChanged={this.onCacheGitHookEnvChanged}
              onSelectedShellChanged={this.onSelectedGitHookEnvShellChanged}
              enableGitHookEnv={
                this.state.enableGitHookEnv ?? defaultHooksEnvEnabledValue
              }
              cacheGitHookEnv={this.state.cacheGitHookEnv ?? true}
              selectedShell={
                this.state.selectedGitHookEnvShell ?? defaultGitHookEnvShell
              }
            />
          </>
        )
        break
      }
      case PreferencesTab.Appearance:
        View = (
          <Appearance
            selectedTabSize={this.props.selectedTabSize}
            onSelectedTabSizeChanged={this.onSelectedTabSizeChanged}
            alwaysShowWorktreeList={this.state.alwaysShowWorktreeList}
            onAlwaysShowWorktreeListChanged={
              this.onAlwaysShowWorktreeListChanged
            }
            selectedDateFormat={
              this.state.selectedDateFormat ?? getDateFormatPreference()
            }
            onSelectedDateFormatChanged={this.onSelectedDateFormatChanged}
            selectedTimeFormat={
              this.state.selectedTimeFormat ?? getTimeFormatPreference()
            }
            onSelectedTimeFormatChanged={this.onSelectedTimeFormatChanged}
            selectedNumberFormat={
              this.state.selectedNumberFormat ?? getNumberFormatPreference()
            }
            onSelectedNumberFormatChanged={this.onSelectedNumberFormatChanged}
            preferAbsoluteDates={
              this.state.preferAbsoluteDates ?? getPreferAbsoluteDates()
            }
            onPreferAbsoluteDatesChanged={this.onPreferAbsoluteDatesChanged}
          />
        )
        break
      case PreferencesTab.Notifications:
        View = (
          <Notifications
            notificationsEnabled={this.state.notificationsEnabled}
            onNotificationsEnabledChanged={this.onNotificationsEnabledChanged}
          />
        )
        break
      case PreferencesTab.Prompts: {
        View = (
          <Prompts
            confirmRepositoryRemoval={this.state.confirmRepositoryRemoval}
            confirmDiscardChanges={this.state.confirmDiscardChanges}
            confirmDiscardChangesPermanently={
              this.state.confirmDiscardChangesPermanently
            }
            confirmDiscardStash={this.state.confirmDiscardStash}
            confirmCheckoutCommit={this.state.confirmCheckoutCommit}
            confirmForcePush={this.state.confirmForcePush}
            confirmUndoCommit={this.state.confirmUndoCommit}
            askForConfirmationOnCommitFilteredChanges={
              this.state.askForConfirmationOnCommitFilteredChanges
            }
            confirmWorktreeRemoval={this.state.confirmWorktreeRemoval}
            onConfirmRepositoryRemovalChanged={
              this.onConfirmRepositoryRemovalChanged
            }
            onConfirmDiscardChangesChanged={this.onConfirmDiscardChangesChanged}
            onConfirmDiscardStashChanged={this.onConfirmDiscardStashChanged}
            onConfirmCheckoutCommitChanged={this.onConfirmCheckoutCommitChanged}
            onConfirmForcePushChanged={this.onConfirmForcePushChanged}
            onConfirmDiscardChangesPermanentlyChanged={
              this.onConfirmDiscardChangesPermanentlyChanged
            }
            onConfirmUndoCommitChanged={this.onConfirmUndoCommitChanged}
            onAskForConfirmationOnCommitFilteredChanges={
              this.onAskForConfirmationOnCommitFilteredChanges
            }
            onConfirmWorktreeRemovalChanged={
              this.onConfirmWorktreeRemovalChanged
            }
            uncommittedChangesStrategy={this.state.uncommittedChangesStrategy}
            onUncommittedChangesStrategyChanged={
              this.onUncommittedChangesStrategyChanged
            }
            showCommitLengthWarning={this.state.showCommitLengthWarning}
            onShowCommitLengthWarningChanged={
              this.onShowCommitLengthWarningChanged
            }
          />
        )
        break
      }
      case PreferencesTab.Advanced: {
        View = (
          <Advanced
            useWindowsOpenSSH={this.state.useWindowsOpenSSH}
            optOutOfUsageTracking={this.state.optOutOfUsageTracking}
            useExternalCredentialHelper={this.state.useExternalCredentialHelper}
            repositoryIndicatorsEnabled={this.state.repositoryIndicatorsEnabled}
            onUseWindowsOpenSSHChanged={this.onUseWindowsOpenSSHChanged}
            onOptOutofReportingChanged={this.onOptOutofReportingChanged}
            onUseExternalCredentialHelperChanged={
              this.onUseExternalCredentialHelperChanged
            }
            onRepositoryIndicatorsEnabledChanged={
              this.onRepositoryIndicatorsEnabledChanged
            }
          />
        )
        break
      }
      case PreferencesTab.Accessibility:
        View = (
          <Accessibility
            underlineLinks={this.state.underlineLinks}
            showDiffCheckMarks={this.state.showDiffCheckMarks}
            onShowDiffCheckMarksChanged={this.onShowDiffCheckMarksChanged}
            onUnderlineLinksChanged={this.onUnderlineLinksChanged}
          />
        )
        break
      default:
        return assertNever(index, `Unknown tab index: ${index}`)
    }

    return (
      <Surface
        className="tab-container"
        role="tabpanel"
        aria-labelledby={this.getTabId(index)}
      >
        {View}
      </Surface>
    )
  }

  private onRepositoryIndicatorsEnabledChanged = (
    repositoryIndicatorsEnabled: boolean
  ) => {
    this.setState({ repositoryIndicatorsEnabled })
  }

  private onLockFileDeleted = () => {
    this.setState({ existingLockFilePath: undefined })
  }

  private onLockFileDeleteError = (e: Error) => {
    this.props.dispatcher.postError(e)
  }

  private onUseWindowsOpenSSHChanged = (useWindowsOpenSSH: boolean) => {
    this.setState({ useWindowsOpenSSH })
  }

  private onShowCommitLengthWarningChanged = (
    showCommitLengthWarning: boolean
  ) => {
    this.setState({ showCommitLengthWarning })
  }

  private onNotificationsEnabledChanged = (notificationsEnabled: boolean) => {
    this.setState({ notificationsEnabled })
  }

  private onOptOutofReportingChanged = (value: boolean) => {
    this.setState({ optOutOfUsageTracking: value })
  }

  private onUseExternalCredentialHelperChanged = (value: boolean) => {
    this.setState({ useExternalCredentialHelper: value })
  }

  private onConfirmRepositoryRemovalChanged = (value: boolean) => {
    this.setState({ confirmRepositoryRemoval: value })
  }

  private onConfirmDiscardChangesChanged = (value: boolean) => {
    this.setState({ confirmDiscardChanges: value })
  }

  private onConfirmDiscardStashChanged = (value: boolean) => {
    this.setState({ confirmDiscardStash: value })
  }

  private onConfirmCheckoutCommitChanged = (value: boolean) => {
    this.setState({ confirmCheckoutCommit: value })
  }

  private onConfirmDiscardChangesPermanentlyChanged = (value: boolean) => {
    this.setState({ confirmDiscardChangesPermanently: value })
  }

  private onConfirmForcePushChanged = (value: boolean) => {
    this.setState({ confirmForcePush: value })
  }

  private onConfirmUndoCommitChanged = (value: boolean) => {
    this.setState({ confirmUndoCommit: value })
  }

  private onAskForConfirmationOnCommitFilteredChanges = (value: boolean) => {
    this.setState({ askForConfirmationOnCommitFilteredChanges: value })
  }

  private onConfirmWorktreeRemovalChanged = (value: boolean) => {
    this.setState({ confirmWorktreeRemoval: value })
  }

  private onUncommittedChangesStrategyChanged = (
    uncommittedChangesStrategy: UncommittedChangesStrategy
  ) => {
    this.setState({ uncommittedChangesStrategy })
  }

  private onCommitterNameChanged = (committerName: string) => {
    this.setState({
      committerName,
      disallowedCharactersMessage: gitAuthorNameIsValid(committerName)
        ? null
        : InvalidGitAuthorNameMessage,
    })
  }

  private onCommitterEmailChanged = (committerEmail: string) => {
    this.setState({ committerEmail })
  }

  private onDefaultBranchChanged = (defaultBranch: string) => {
    this.setState({ defaultBranch })
  }

  private onSelectedEditorChanged = (editor: string) => {
    this.setState({ selectedExternalEditor: editor })
  }

  private onSelectedShellChanged = (shell: Shell) => {
    this.setState({ selectedShell: shell })
  }

  private onSelectedDateFormatChanged = (selectedDateFormat: DateFormat) => {
    this.setState({ selectedDateFormat })
  }

  private onSelectedTimeFormatChanged = (selectedTimeFormat: TimeFormat) => {
    this.setState({ selectedTimeFormat })
  }

  private onSelectedNumberFormatChanged = (
    selectedNumberFormat: INumberFormat
  ) => {
    this.setState({ selectedNumberFormat })
  }

  private onPreferAbsoluteDatesChanged = (preferAbsoluteDates: boolean) => {
    this.setState({ preferAbsoluteDates })
  }

  private onUseCustomEditorChanged = (useCustomEditor: boolean) => {
    this.setState({ useCustomEditor })
  }

  private onCustomEditorChanged = (customEditor: ICustomIntegration) => {
    this.setState({ customEditor })
  }

  private onUseCustomShellChanged = (useCustomShell: boolean) => {
    this.setState({ useCustomShell })
  }

  private onCustomShellChanged = (customShell: ICustomIntegration) => {
    this.setState({ customShell })
  }

  private onUnderlineLinksChanged = (underlineLinks: boolean) => {
    this.setState({ underlineLinks })
  }

  private onShowDiffCheckMarksChanged = (showDiffCheckMarks: boolean) => {
    this.setState({ showDiffCheckMarks })
  }

  private onSelectedTabSizeChanged = (tabSize: number) => {
    this.props.dispatcher.setSelectedTabSize(tabSize)
  }

  private onAlwaysShowWorktreeListChanged = (
    alwaysShowWorktreeList: boolean
  ) => {
    this.setState({ alwaysShowWorktreeList })
  }

  private renderFooter() {
    const hasDisabledError =
      this.state.commitIdentityMode === 'git'
        ? this.state.disallowedCharactersMessage != null
        : this.getManagedIdentities().some(
            identity => !isValidManagedCommitIdentity(identity)
          )

    return (
      <Modal.Footer className="dialog-footer">
        <ButtonGroup className="button-group">
          <Button variant="secondary" className="button-component" type="reset">
            取消
          </Button>
          <Button
            variant="primary"
            className="button-component"
            type="submit"
            isDisabled={hasDisabledError}
          >
            保存
          </Button>
        </ButtonGroup>
      </Modal.Footer>
    )
  }

  private onCommitIdentityModeChanged = (
    commitIdentityMode: CommitIdentityMode
  ) => {
    this.setState({ commitIdentityMode })
  }

  private onManageExternalApplicationsChanged = (
    manageExternalApplications: boolean
  ) => {
    this.setState({ manageExternalApplications })
  }

  private getManagedIdentities() {
    return this.props.commitIdentitySettings.identities.map(identity => {
      const edit = this.state.commitIdentityEdits.find(e =>
        isSameAccount(e, identity)
      )
      // Mirror how saving turns staged edits into overrides.
      return {
        ...identity,
        ...edit,
        nameOverridden: identity.nameOverridden || edit?.name !== undefined,
        emailOverridden: identity.emailOverridden || edit?.email !== undefined,
      }
    })
  }

  private onManagedIdentityChanged = (edit: ICommitIdentityEdit) => {
    this.setState(state => ({
      commitIdentityEdits: [
        ...state.commitIdentityEdits.filter(i => !isSameAccount(i, edit)),
        {
          ...state.commitIdentityEdits.find(i => isSameAccount(i, edit)),
          ...edit,
        },
      ],
    }))
  }

  private onSave = async () => {
    const { dispatcher } = this.props

    try {
      let shouldRefreshAuthor = false

      if (
        this.state.commitIdentityMode === 'git' &&
        this.state.committerName !== this.state.initialCommitterName
      ) {
        await setGlobalConfigValue('user.name', this.state.committerName)
        shouldRefreshAuthor = true
      }

      if (
        this.state.commitIdentityMode === 'git' &&
        this.state.committerEmail !== this.state.initialCommitterEmail
      ) {
        await setGlobalConfigValue('user.email', this.state.committerEmail)
        shouldRefreshAuthor = true
      }

      await dispatcher.updateCommitIdentitySettings(
        this.state.commitIdentityMode,
        this.state.commitIdentityMode === 'desktop'
          ? this.state.commitIdentityEdits
          : [],
        this.state.manageExternalApplications
      )

      if (this.props.repository !== null && shouldRefreshAuthor) {
        dispatcher.refreshAuthor(this.props.repository)
      }

      // If the entered default branch is empty, we don't store it and keep
      // the previous value.
      // We do this because the preferences dialog doesn't have error states,
      // and since the preferences dialog have a global "Save" button (that will
      // save all the changes performed in every single tab), we cannot
      // block the user from clicking "Save" because the entered branch is not valid
      // (they will not be able to know the issue if they are in a different tab).
      if (
        this.state.defaultBranch.length > 0 &&
        this.state.defaultBranch !== this.state.initialDefaultBranch
      ) {
        await setDefaultBranch(this.state.defaultBranch)
      }

      if (
        this.props.repositoryIndicatorsEnabled !==
        this.state.repositoryIndicatorsEnabled
      ) {
        dispatcher.setRepositoryIndicatorsEnabled(
          this.state.repositoryIndicatorsEnabled
        )
      }

      if (this.state.hooksPreferencesDirty) {
        if (this.state.enableGitHookEnv !== undefined) {
          setHooksEnvEnabled(this.state.enableGitHookEnv)
        }

        if (this.state.cacheGitHookEnv !== undefined) {
          setCacheHooksEnv(this.state.cacheGitHookEnv)
        }

        if (this.state.selectedGitHookEnvShell !== undefined) {
          setGitHookEnvShell(this.state.selectedGitHookEnvShell)
        }
      }
    } catch (e) {
      if (isConfigFileLockError(e)) {
        const lockFilePath = parseConfigLockFilePathFromError(e.result)

        if (lockFilePath !== null) {
          this.setState({
            existingLockFilePath: lockFilePath,
            selectedIndex: PreferencesTab.Git,
          })
          return
        }
      }

      this.props.onDismissed()
      dispatcher.postError(e)
      return
    }

    dispatcher.setUseWindowsOpenSSH(this.state.useWindowsOpenSSH)
    dispatcher.setShowCommitLengthWarning(this.state.showCommitLengthWarning)
    dispatcher.setNotificationsEnabled(this.state.notificationsEnabled)

    await dispatcher.setStatsOptOut(this.state.optOutOfUsageTracking, false)

    const { useCustomEditor, customEditor, useCustomShell, customShell } =
      this.state

    const isValidCustomEditor =
      customEditor && (await isValidCustomIntegration(customEditor))
    dispatcher.setUseCustomEditor(useCustomEditor && isValidCustomEditor)
    if (isValidCustomEditor) {
      dispatcher.setCustomEditor(customEditor)
    }

    const isValidCustomShell =
      customShell && (await isValidCustomIntegration(customShell))
    dispatcher.setUseCustomShell(useCustomShell && isValidCustomShell)
    if (isValidCustomShell) {
      dispatcher.setCustomShell(customShell)
    }

    if (
      this.props.useExternalCredentialHelper !==
      this.state.useExternalCredentialHelper
    ) {
      dispatcher.setUseExternalCredentialHelper(
        this.state.useExternalCredentialHelper
      )
    }

    await dispatcher.setConfirmRepoRemovalSetting(
      this.state.confirmRepositoryRemoval
    )

    await dispatcher.setConfirmForcePushSetting(this.state.confirmForcePush)

    await dispatcher.setConfirmDiscardStashSetting(
      this.state.confirmDiscardStash
    )

    await dispatcher.setConfirmCheckoutCommitSetting(
      this.state.confirmCheckoutCommit
    )

    await dispatcher.setConfirmUndoCommitSetting(this.state.confirmUndoCommit)
    await dispatcher.setConfirmCommitFilteredChanges(
      this.state.askForConfirmationOnCommitFilteredChanges
    )
    await dispatcher.setConfirmWorktreeRemovalSetting(
      this.state.confirmWorktreeRemoval
    )

    if (this.state.selectedExternalEditor) {
      await dispatcher.setExternalEditor(this.state.selectedExternalEditor)
    }
    await dispatcher.setShell(this.state.selectedShell)
    await dispatcher.setConfirmDiscardChangesSetting(
      this.state.confirmDiscardChanges
    )
    await dispatcher.setConfirmDiscardChangesPermanentlySetting(
      this.state.confirmDiscardChangesPermanently
    )

    await dispatcher.setUncommittedChangesStrategySetting(
      this.state.uncommittedChangesStrategy
    )

    dispatcher.setUnderlineLinksSetting(this.state.underlineLinks)

    dispatcher.setDiffCheckMarksSetting(this.state.showDiffCheckMarks)
    dispatcher.setAlwaysShowWorktreeList(this.state.alwaysShowWorktreeList)

    if (this.state.selectedDateFormat !== undefined) {
      setDateFormatPreference(this.state.selectedDateFormat)
    }

    if (this.state.selectedTimeFormat !== undefined) {
      setTimeFormatPreference(this.state.selectedTimeFormat)
    }

    if (this.state.selectedNumberFormat !== undefined) {
      setNumberFormatPreference(this.state.selectedNumberFormat)
    }

    if (this.state.preferAbsoluteDates !== undefined) {
      dispatcher.setPreferAbsoluteDates(this.state.preferAbsoluteDates)
    }

    this.props.onDismissed()
  }

  private onTabClicked = (selectedIndex: number) => {
    this.setState({ selectedIndex })
  }
}

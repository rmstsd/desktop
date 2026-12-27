import { Surface } from '../lib/antd-ui/surface'
import { preserveChildFocus } from '../lib/focus-within'

import { Popover as HeroPopover } from '../lib/antd-ui/popover'
import { showEditMenu } from '../lib/edit-menu'
import { TextArea } from '../lib/antd-ui/textarea'
import { controlAttributes } from '../lib/aria-types'
import { Tooltip } from '../lib/antd-ui/tooltip'
import { Link } from '../lib/antd-ui/link'
import { openExternalLink } from '../lib/open-external-link'
import { Spinner } from '../lib/antd-ui/spinner'
import { Button as HeroButton } from '../lib/antd-ui/button'
import { Label } from '../lib/antd-ui/label'
import * as React from 'react'
import classNames from 'classnames'
import {
  AutocompletingTextArea,
  AutocompletingInput,
  IAutocompletionProvider,
} from '../autocompletion'
import { CommitIdentity } from '../../models/commit-identity'
import {
  DefaultCommitMessage,
  ICommitMessage,
} from '../../models/commit-message'
import {
  AssistedCommitRunState,
  isAssistedCommitRepositoryLocked,
} from '../../models/assisted-commit-run'
import { isRepositoryAffectedByAssistedCommit } from '../../lib/git/repository-operation'
import { Repository } from '../../models/repository'

import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'
import { Author, UnknownAuthor, isKnownAuthor } from '../../models/author'
import { IMenuItem } from '../../lib/menu-item'
import { Commit, ICommitContext } from '../../models/commit'
import { startTimer } from '../lib/timing'
import { CommitWarning, CommitWarningIcon } from './commit-warning'

import { ForkLabel } from '../forks/fork-label'

import { CommitOptions, Foldout, FoldoutType } from '../../lib/app-state'
import { IAvatarUser, getAvatarUserFromAuthor } from '../../models/avatar'
import { showContextualMenu } from '../../lib/menu-item'
import { Account, isEnterpriseAccount } from '../../models/account'
import {
  CommitMessageAvatar,
  CommitMessageAvatarWarningType,
} from './commit-message-avatar'
import {
  getStealthEmailForUser,
  isAttributableEmailFor,
  lookupPreferredEmail,
} from '../../lib/email'
import { Popup, PopupType } from '../../models/popup'
import { RepositorySettingsTab } from '../repository-settings/repository-settings'
import { IdealSummaryLength } from '../../lib/wrap-rich-text-commit-message'
import { isEmptyOrWhitespace } from '../../lib/is-empty-or-whitespace'

import { PreferencesTab } from '../../models/preferences'
import {
  RepoRuleEnforced,
  RepoRulesInfo,
  RepoRulesMetadataFailures,
} from '../../models/repo-rules'
import { IAheadBehind } from '../../models/branch'

import { RepoRulesetsForBranchLink } from '../repository-rules/repo-rulesets-for-branch-link'
import { RepoRulesMetadataFailureList } from '../repository-rules/repo-rules-failure-list'
import { formatCommitMessage } from '../../lib/format-commit-message'
import { useRepoRulesLogic } from '../../lib/helpers/repo-rules'
import { isDotCom } from '../../lib/endpoint-capabilities'
import { HookProgress } from '../../lib/git'
import { assertNever } from '../../lib/fatal-error'
import { CommitIdentityMode } from '../../lib/managed-commit-identity'
import { getRepositoryAccountIdentity } from '../../models/repository'

interface ICreateCommitOptions {
  warnUnknownAuthors: boolean
  warnFilesNotVisible: boolean
}

interface ICommitMessageProps {
  readonly commitIdentityMode?: CommitIdentityMode
  readonly onCreateCommit: (context: ICommitContext) => Promise<boolean>
  readonly branch: string | null
  readonly commitAuthor: CommitIdentity | null
  readonly anyFilesSelected: boolean
  readonly filesToBeCommittedCount?: number
  /** Whether the user can see all the files to commit in the changes list. They
   * may not be able to if the list is filtered */
  readonly showPromptForCommittingFileHiddenByFilter?: boolean
  readonly isShowingModal: boolean
  readonly isShowingFoldout: boolean

  /**
   * Whether it's possible to select files for commit, affects messaging
   * when commit button is disabled
   */
  readonly anyFilesAvailable: boolean
  readonly focusCommitMessage: boolean
  readonly commitMessage: ICommitMessage | null
  readonly pushAfterCommit?: boolean
  readonly canPushAfterCommit?: boolean
  readonly onPushAfterCommitChanged?: (enabled: boolean) => void
  readonly repository: Repository
  readonly repositoryAccount: Account | null
  readonly autocompletionProviders: ReadonlyArray<IAutocompletionProvider<any>>
  readonly isCommitting?: boolean
  readonly hookProgress: HookProgress | null
  readonly onShowCommitProgress: (() => void) | undefined
  readonly repositoryMutationBlocked?: boolean
  readonly assistedCommitState?: AssistedCommitRunState
  readonly commitToAmend: Commit | null
  readonly placeholder: string
  readonly prepopulateCommitSummary: boolean
  readonly showBranchProtected: boolean
  readonly repoRulesInfo: RepoRulesInfo
  readonly aheadBehind: IAheadBehind | null
  readonly showNoWriteAccess: boolean

  /**
   * Whether or not to show a input labels (Default: false)
   */
  readonly showInputLabels?: boolean

  /** Show only the summary inline in the changes sidebar. */
  readonly summaryOnly?: boolean

  /** Existing attribution restored from the original commits. */
  readonly coAuthors: ReadonlyArray<Author>

  /** Whether this component should show its onboarding tutorial nudge arrow */
  readonly shouldNudge?: boolean

  readonly commitSpellcheckEnabled: boolean

  readonly showCommitLengthWarning: boolean

  /** Optional text to override default commit button text */
  readonly commitButtonText?: string

  readonly mostRecentLocalCommit: Commit | null

  readonly onConfirmCommitWithUnknownCoAuthors: (
    coAuthors: ReadonlyArray<UnknownAuthor>,
    onCommitAnyway: () => void
  ) => void

  /**
   * Called when the component unmounts to give callers the ability
   * to persist the commit message (i.e. when switching between changes
   * and history view).
   */
  readonly onPersistCommitMessage?: (message: ICommitMessage) => void

  /**
   * Called when the component has given the commit message focus due to
   * `focusCommitMessage` being set. Used to reset the `focusCommitMessage`
   * prop.
   */
  readonly onCommitMessageFocusSet: () => void

  /**
   * Called when the user email in Git config has been updated to refresh
   * the repository state.
   */
  readonly onRefreshAuthor: () => void
  readonly onUpdateCommitEmail: (email: string) => Promise<void>

  readonly onShowPopup: (popup: Popup) => void
  readonly onShowFoldout: (foldout: Foldout) => void
  readonly onCommitSpellcheckEnabledChanged: (enabled: boolean) => void
  readonly onStopAmending: () => void
  readonly onShowCreateForkDialog: () => void
  readonly onFilesToCommitNotVisible?: (onCommitAnyway: () => void) => void
  readonly onSuccessfulCommitCreated?: () => void
  readonly accounts: ReadonlyArray<Account>

  /** Optional to add an id to a message that should be provided as an aria
   * description of the submit button */
  readonly submitButtonAriaDescribedBy?: string

  /**
   * Whether or not to skip blocking commit hooks when creating commits
   * by means of passing the `--no-verify` flag to git commit
   */
  readonly skipCommitHooks: boolean

  /**
   * Whether or not to add a `Signed-off-by` trailer to commit messages
   * by means of passing the `--signoff` flag to git commit
   */
  readonly signOffCommits: boolean

  /**
   * Whether or not to allow creating a commit without any file changes
   * by means of passing the `--allow-empty` flag to git commit.
   * This option resets to false after each commit.
   */
  readonly allowEmptyCommit: boolean

  /**
   * Whether or not to show the "Allow empty commit" option in the commit
   * options context menu. Should be false when the CommitMessage component
   * is used in contexts where empty commits are not applicable, such as the
   * squash commit dialog.
   */
  readonly showAllowEmptyCommitOption?: boolean

  /** Callback to set commit options for the given repository */
  readonly onUpdateCommitOptions: (
    repository: Repository,
    options: Partial<CommitOptions>
  ) => void
}

interface ICommitMessageState {
  readonly commitMessage: ICommitMessage

  /**
   * Whether or not the description text area has more text that's
   * obscured by the action bar. Note that this will always be
   * false when there's no action bar.
   */
  readonly descriptionObscured: boolean
  readonly isDescriptionOpen: boolean

  readonly isCommittingStatusMessage: string

  readonly repoRulesEnabled: boolean

  readonly isRuleFailurePopoverOpen: boolean

  readonly repoRuleCommitMessageFailures: RepoRulesMetadataFailures
  readonly repoRuleCommitAuthorFailures: RepoRulesMetadataFailures
  readonly repoRuleBranchNameFailures: RepoRulesMetadataFailures
}

export class CommitMessage extends React.Component<
  ICommitMessageProps,
  ICommitMessageState
> {
  private descriptionComponent: AutocompletingTextArea | null = null

  private wrapperRef = React.createRef<HTMLDivElement>()
  private summaryGroupRef = React.createRef<HTMLDivElement>()
  private summaryTextInput: HTMLInputElement | null = null

  private descriptionTextArea: HTMLTextAreaElement | null = null
  private descriptionTextAreaScrollDebounceId: number | null = null

  private readonly COMMIT_MSG_ERROR_BTN_ID = 'commit-message-failure-hint'

  public constructor(props: ICommitMessageProps) {
    super(props)
    const { commitMessage } = this.props

    this.state = {
      commitMessage: commitMessage ?? DefaultCommitMessage,
      descriptionObscured: false,
      isDescriptionOpen: false,
      isCommittingStatusMessage: '',
      repoRulesEnabled: false,
      isRuleFailurePopoverOpen: false,
      repoRuleCommitMessageFailures: new RepoRulesMetadataFailures(),
      repoRuleCommitAuthorFailures: new RepoRulesMetadataFailures(),
      repoRuleBranchNameFailures: new RepoRulesMetadataFailures(),
    }
  }

  // Persist our current commit message if the caller wants to
  public componentWillUnmount() {
    const { props, state } = this
    props.onPersistCommitMessage?.(state.commitMessage)
    window.removeEventListener('keydown', this.onKeyDown)
    this.onDescriptionTextAreaRef(null)
  }

  public async componentDidMount() {
    window.addEventListener('keydown', this.onKeyDown)
    if (this.props.focusCommitMessage) {
      this.focusSummary()
    }
    await this.updateRepoRuleFailures(undefined, undefined, true)
  }

  /**
   * Special case for the summary/description being reset (empty) after a commit
   * and the commit state changing thereafter, needing a sync with incoming props.
   * We prefer the current UI state values if the user updated them manually.
   *
   * NOTE: although using the lifecycle method is generally an anti-pattern, we
   * (and the React docs) believe it to be the right answer for this situation, see:
   * https://reactjs.org/docs/react-component.html#unsafe_componentwillreceiveprops
   */
  public componentWillReceiveProps(nextProps: ICommitMessageProps) {
    const { commitMessage } = nextProps

    if (!commitMessage || commitMessage === this.props.commitMessage) {
      return
    }

    if (commitMessage.timestamp > this.state.commitMessage.timestamp) {
      this.setState({
        commitMessage,
        isDescriptionOpen: false,
      })
    }
  }

  public async componentDidUpdate(
    prevProps: ICommitMessageProps,
    prevState: ICommitMessageState
  ) {
    if (
      this.props.focusCommitMessage &&
      this.props.focusCommitMessage !== prevProps.focusCommitMessage
    ) {
      this.focusSummary()
    }

    if (
      prevProps.isCommitting !== this.props.isCommitting &&
      this.props.isCommitting &&
      this.state.isCommittingStatusMessage === ''
    ) {
      this.setState({ isCommittingStatusMessage: this.getButtonTitle() })
    }

    if (
      (this.props.assistedCommitState === undefined ||
        !isAssistedCommitRepositoryLocked(this.props.assistedCommitState)) &&
      (prevProps.assistedCommitState === undefined ||
        !isAssistedCommitRepositoryLocked(prevProps.assistedCommitState)) &&
      prevProps.mostRecentLocalCommit?.sha !==
        this.props.mostRecentLocalCommit?.sha &&
      this.props.mostRecentLocalCommit !== null
    ) {
      this.setState({
        isCommittingStatusMessage: `刚刚提交了“${this.props.mostRecentLocalCommit.summary}”（SHA ${this.props.mostRecentLocalCommit.shortSha}）`,
      })
    }

    await this.updateRepoRuleFailures(prevProps, prevState)
  }

  private async updateRepoRuleFailures(
    prevProps?: ICommitMessageProps,
    prevState?: ICommitMessageState,
    forceUpdate: boolean = false
  ) {
    let repoRulesEnabled = this.state.repoRulesEnabled
    if (
      forceUpdate ||
      prevProps?.repository !== this.props.repository ||
      prevProps?.repositoryAccount !== this.props.repositoryAccount
    ) {
      repoRulesEnabled = useRepoRulesLogic(
        this.props.repositoryAccount,
        this.props.repository
      )
      this.setState({ repoRulesEnabled })
    }

    if (!repoRulesEnabled) {
      return
    }

    await this.updateRepoRulesCommitMessageFailures(
      prevProps,
      prevState,
      forceUpdate
    )
    this.updateRepoRulesCommitAuthorFailures(prevProps, forceUpdate)
    this.updateRepoRulesBranchNameFailures(prevProps, forceUpdate)
  }

  private async updateRepoRulesCommitMessageFailures(
    prevProps?: ICommitMessageProps,
    prevState?: ICommitMessageState,
    forceUpdate?: boolean
  ) {
    if (
      forceUpdate ||
      prevState?.commitMessage.summary !== this.state.commitMessage.summary ||
      prevState?.commitMessage.description !==
        this.state.commitMessage.description ||
      prevProps?.coAuthors !== this.props.coAuthors ||
      prevProps?.commitToAmend !== this.props.commitToAmend ||
      prevProps?.repository !== this.props.repository ||
      prevProps?.repoRulesInfo.commitMessagePatterns !==
        this.props.repoRulesInfo.commitMessagePatterns
    ) {
      let summary = this.state.commitMessage.summary
      if (!summary && !this.state.commitMessage.description) {
        summary = this.summaryOrPlaceholder
      }

      const context: ICommitContext = {
        summary,
        description: this.state.commitMessage.description,
        trailers: this.getCoAuthorTrailers(),
        amend: this.props.commitToAmend !== null,
        messageGeneratedByCopilot:
          this.state.commitMessage.generatedByCopilot ?? false,
      }

      const msg = await formatCommitMessage(this.props.repository, context)
      const failures =
        this.props.repoRulesInfo.commitMessagePatterns.getFailedRules(msg)

      this.setState({ repoRuleCommitMessageFailures: failures })
    }
  }

  private updateRepoRulesCommitAuthorFailures(
    prevProps?: ICommitMessageProps,
    forceUpdate?: boolean
  ) {
    if (
      forceUpdate ||
      prevProps?.commitAuthor?.email !== this.props.commitAuthor?.email ||
      prevProps?.repoRulesInfo.commitAuthorEmailPatterns !==
        this.props.repoRulesInfo.commitAuthorEmailPatterns
    ) {
      const email = this.props.commitAuthor?.email
      let failures: RepoRulesMetadataFailures

      if (!email) {
        failures = new RepoRulesMetadataFailures()
      } else {
        failures =
          this.props.repoRulesInfo.commitAuthorEmailPatterns.getFailedRules(
            email
          )
      }

      this.setState({ repoRuleCommitAuthorFailures: failures })
    }
  }

  private updateRepoRulesBranchNameFailures(
    prevProps?: ICommitMessageProps,
    forceUpdate?: boolean
  ) {
    if (
      forceUpdate ||
      prevProps?.branch !== this.props.branch ||
      prevProps?.repoRulesInfo.branchNamePatterns !==
        this.props.repoRulesInfo.branchNamePatterns
    ) {
      const branch = this.props.branch
      let failures: RepoRulesMetadataFailures

      if (!branch) {
        failures = new RepoRulesMetadataFailures()
      } else {
        failures =
          this.props.repoRulesInfo.branchNamePatterns.getFailedRules(branch)
      }

      this.setState({ repoRuleBranchNameFailures: failures })
    }
  }

  private clearCommitMessage() {
    this.setState({
      commitMessage: DefaultCommitMessage,
      isDescriptionOpen: false,
    })
  }

  private focusSummary() {
    if (this.summaryTextInput !== null) {
      this.summaryTextInput.focus()
      this.props.onCommitMessageFocusSet()
    }
  }

  private onSummaryChanged = (summary: string) => {
    if (this.isBusy) {
      return
    }

    this.setState({
      commitMessage: {
        ...this.state.commitMessage,
        summary,
        // Since this method is called when the user types, we can assume
        // that the commit message was not generated by Copilot (anymore).
        generatedByCopilot: false,
        timestamp: Date.now(),
      },
    })
  }

  private onDescriptionChanged = (description: string) => {
    if (this.isBusy) {
      return
    }

    this.setState({
      commitMessage: {
        ...this.state.commitMessage,
        description,
        // Since this method is called when the user types, we can assume
        // that the commit message was not generated by Copilot (anymore).
        generatedByCopilot: false,
        timestamp: Date.now(),
      },
    })
  }

  private onSubmit = () => {
    this.createCommit()
  }

  private get isBusy() {
    return (
      this.props.isCommitting === true ||
      (this.props.assistedCommitState !== undefined &&
        isAssistedCommitRepositoryLocked(this.props.assistedCommitState)) ||
      isRepositoryAffectedByAssistedCommit(this.props.repository.path)
    )
  }

  private getCoAuthorTrailers() {
    const { coAuthors } = this.props
    const token = 'Co-Authored-By'
    return this.props.repository.gitHubRepository !== null
      ? coAuthors
          .filter(isKnownAuthor)
          .map(a => ({ token, value: `${a.name} <${a.email}>` }))
      : []
  }

  private get summaryOrPlaceholder() {
    return this.props.prepopulateCommitSummary &&
      !this.state.commitMessage.summary
      ? this.props.placeholder
      : this.state.commitMessage.summary
  }

  private async createCommit(options?: ICreateCommitOptions) {
    const { description } = this.state.commitMessage

    if (!this.isManualCommitButtonEnabled()) {
      return
    }

    if (options?.warnUnknownAuthors !== false) {
      const unknownAuthors = this.props.coAuthors.filter(
        (author): author is UnknownAuthor => !isKnownAuthor(author)
      )

      if (unknownAuthors.length > 0) {
        this.props.onConfirmCommitWithUnknownCoAuthors(unknownAuthors, () =>
          this.createCommit({
            warnUnknownAuthors: false,
            warnFilesNotVisible: options?.warnFilesNotVisible !== false,
          })
        )
        return
      }
    }

    const trailers = this.getCoAuthorTrailers()

    const commitContext: ICommitContext = {
      summary: this.summaryOrPlaceholder,
      description,
      trailers,
      amend: this.props.commitToAmend !== null,
      messageGeneratedByCopilot:
        this.state.commitMessage.generatedByCopilot ?? false,
    }

    if (
      options?.warnFilesNotVisible !== false &&
      this.props.showPromptForCommittingFileHiddenByFilter === true &&
      this.props.onFilesToCommitNotVisible
    ) {
      this.props.onFilesToCommitNotVisible(() =>
        this.createCommit({
          warnUnknownAuthors: options?.warnUnknownAuthors === true,
          warnFilesNotVisible: false,
        })
      )
      return
    }

    const timer = startTimer('create commit', this.props.repository)
    const commitCreated = await this.props.onCreateCommit(commitContext)
    timer.done()

    if (commitCreated) {
      this.props.onSuccessfulCommitCreated?.()
      this.clearCommitMessage()
    }
  }

  private canCommit(): boolean {
    return (
      (((this.props.anyFilesSelected === true ||
        this.props.allowEmptyCommit === true) &&
        this.state.commitMessage.summary.length > 0) ||
        this.props.prepopulateCommitSummary) &&
      !this.hasRepoRuleFailure()
    )
  }

  private canAmend(): boolean {
    return (
      this.props.commitToAmend !== null &&
      (this.state.commitMessage.summary.length > 0 ||
        this.props.prepopulateCommitSummary) &&
      !this.hasRepoRuleFailure()
    )
  }

  /**
   * Whether the user will be prevented from pushing this commit due to a repo rule failure.
   */
  private hasRepoRuleFailure(checkCommitMessage: boolean = true): boolean {
    const { aheadBehind, repoRulesInfo } = this.props

    if (!this.state.repoRulesEnabled) {
      return false
    }

    return (
      repoRulesInfo.basicCommitWarning === true ||
      repoRulesInfo.signedCommitsRequired === true ||
      repoRulesInfo.pullRequestRequired === true ||
      (checkCommitMessage &&
        this.state.repoRuleCommitMessageFailures.status === 'fail') ||
      this.state.repoRuleCommitAuthorFailures.status === 'fail' ||
      (aheadBehind === null &&
        (repoRulesInfo.creationRestricted === true ||
          this.state.repoRuleBranchNameFailures.status === 'fail'))
    )
  }

  private canExcecuteCommitShortcut(event: KeyboardEvent) {
    // Once upon a time the CommitMessage component was only ever used in the
    // changes view so it was safe to bind to the keyDown event of the Window in
    // order to allow users to hit CmdOrCtrl+Enter to commit from pretty much
    // anywhere in the app as long as the changes view was active and we weren't
    // showing a modal or foldout.
    //
    // Now that the CommitMessage component is used in other places, such as in
    // the squash dialog we still want the CmdOrCtrl+Enter shortcut to work
    // so we'll allow the shortcut even if a dialog is open as long as it's
    // coming from within the component itself.
    return (
      (event.target instanceof Node &&
        this.wrapperRef.current?.contains(event.target)) ||
      (!this.props.isShowingFoldout && !this.props.isShowingModal)
    )
  }

  private onKeyDown = (event: KeyboardEvent) => {
    if (event.defaultPrevented) {
      return
    }

    const isShortcutKey = __DARWIN__ ? event.metaKey : event.ctrlKey
    if (
      !isShortcutKey ||
      event.key !== 'Enter' ||
      !this.canExcecuteCommitShortcut(event)
    ) {
      return
    }

    if (this.isManualCommitButtonEnabled()) {
      this.createCommit()
      event.preventDefault()
    }
  }

  private renderAvatar() {
    const { commitAuthor, repository } = this.props
    const { gitHubRepository } = repository
    const avatarUser: IAvatarUser | undefined =
      commitAuthor !== null
        ? getAvatarUserFromAuthor(commitAuthor, gitHubRepository)
        : undefined

    const repositoryAccount = this.props.repositoryAccount
    const accountEmails =
      repositoryAccount?.emails.filter(e => e.verified).map(e => e.email) ?? []

    if (repositoryAccount && isDotCom(repositoryAccount.endpoint)) {
      const { id, login, endpoint } = repositoryAccount
      const stealthEmail = getStealthEmailForUser(id, login, endpoint)

      if (
        !accountEmails
          .map(x => x.toLowerCase())
          .includes(stealthEmail.toLowerCase())
      ) {
        accountEmails.push(stealthEmail)
      }
    }

    const email = commitAuthor?.email

    let warningType: CommitMessageAvatarWarningType = 'none'
    if (email !== undefined) {
      if (
        this.state.repoRulesEnabled &&
        this.state.repoRuleCommitAuthorFailures.status !== 'pass'
      ) {
        warningType = 'disallowedEmail'
      } else if (
        repositoryAccount !== null &&
        repositoryAccount !== undefined &&
        isAttributableEmailFor(repositoryAccount, email) === false
      ) {
        warningType = 'misattribution'
      }
    }

    return (
      <CommitMessageAvatar
        isActive={!this.isBusy}
        managedAccount={
          this.props.commitIdentityMode === 'desktop'
            ? (getRepositoryAccountIdentity(repository) ?? undefined)
            : undefined
        }
        managedAccountSignedOut={repositoryAccount == null}
        user={avatarUser}
        email={commitAuthor?.email}
        isEnterpriseAccount={
          repositoryAccount !== null && isEnterpriseAccount(repositoryAccount)
        }
        warningType={warningType}
        emailRuleFailures={this.state.repoRuleCommitAuthorFailures}
        branch={this.props.branch}
        accountEmails={accountEmails}
        preferredAccountEmail={
          repositoryAccount !== null && repositoryAccount !== undefined
            ? lookupPreferredEmail(repositoryAccount)
            : ''
        }
        onUpdateEmail={this.onUpdateUserEmail}
        onOpenRepositorySettings={this.onOpenRepositorySettings}
        onOpenGitSettings={this.onOpenGitSettings}
        repository={repository}
        accounts={this.props.accounts}
      />
    )
  }

  private onUpdateUserEmail = async (email: string) => {
    await this.props.onUpdateCommitEmail(email)
    this.props.onRefreshAuthor()
  }

  private onOpenRepositorySettings = () => {
    this.props.onShowPopup({
      type: PopupType.RepositorySettings,
      repository: this.props.repository,
      initialSelectedTab: RepositorySettingsTab.GitConfig,
    })
  }

  private onOpenGitSettings = () => {
    this.props.onShowPopup({
      type: PopupType.Preferences,
      initialSelectedTab: PreferencesTab.Git,
    })
  }

  private onAutocompletingInputContextMenu = () => {
    showContextualMenu(
      [
        { role: 'editMenu' },
        { type: 'separator' },
        this.getCommitSpellcheckEnabilityMenuItem(
          this.props.commitSpellcheckEnabled
        ),
      ],
      true
    )
  }

  private getCommitSpellcheckEnabilityMenuItem(isEnabled: boolean): IMenuItem {
    const enableLabel = '启用提交拼写检查'
    const disableLabel = '关闭提交拼写检查'
    return {
      label: isEnabled ? disableLabel : enableLabel,
      action: () => this.props.onCommitSpellcheckEnabledChanged(!isEnabled),
    }
  }

  private renderCommitOptionsButton() {
    const ariaLabel = '配置提交选项'

    return (
      <Tooltip delay={400} isDisabled={!ariaLabel}>
        <HeroButton
          variant="secondary"
          className={classNames(
            'button-component',
            classNames('commit-options-button', {
              'default-options':
                !this.props.skipCommitHooks &&
                !this.props.signOffCommits &&
                !this.props.allowEmptyCommit &&
                this.props.pushAfterCommit !== true,
            })
          )}
          isDisabled={this.isBusy}
          onClick={this.onCommitOptionsButtonClick}
          {...controlAttributes({ label: ariaLabel, haspopup: 'menu' })}
        >
          <Octicon symbol={octicons.gear} />
        </HeroButton>
        <Tooltip.Content>{ariaLabel}</Tooltip.Content>
      </Tooltip>
    )
  }

  private onCommitOptionsButtonClick = (
    e: React.MouseEvent<HTMLButtonElement>
  ) => {
    e.preventDefault()
    if (this.isBusy) {
      return
    }

    const items: IMenuItem[] = []

    if (this.props.onPushAfterCommitChanged !== undefined) {
      items.push({
        type: 'checkbox',
        checked: this.props.pushAfterCommit === true,
        enabled:
          !this.isBusy &&
          this.props.canPushAfterCommit !== false &&
          this.props.commitToAmend === null &&
          !this.props.repository.isTutorialRepository,
        label: '提交后推送',
        action: this.onPushAfterCommitChanged,
      })
    }

    items.push({
      type: 'checkbox',
      checked: this.props.skipCommitHooks,
      enabled: !this.isBusy,
      label: '跳过 Git 钩子',
      action: () => {
        this.updateCommitOptions({
          skipCommitHooks: !this.props.skipCommitHooks,
        })
      },
    })

    items.push({
      type: 'checkbox',
      checked: this.props.signOffCommits,
      enabled: !this.isBusy,
      label: '添加 Signed-off-by 签署行',
      action: () => {
        this.updateCommitOptions({
          signOffCommits: !this.props.signOffCommits,
        })
      },
    })

    if (this.props.showAllowEmptyCommitOption) {
      items.push({
        type: 'checkbox',
        checked: this.props.allowEmptyCommit,
        enabled: !this.isBusy,
        label: '允许空提交',
        action: () => {
          this.updateCommitOptions({
            allowEmptyCommit: !this.props.allowEmptyCommit,
          })
        },
      })
    }

    showContextualMenu(items)
  }

  private onPushAfterCommitChanged = () => {
    if (
      !this.isBusy &&
      this.props.canPushAfterCommit !== false &&
      this.props.commitToAmend === null &&
      !this.props.repository.isTutorialRepository
    ) {
      this.props.onPushAfterCommitChanged?.(this.props.pushAfterCommit !== true)
    }
  }

  private updateCommitOptions(options: Partial<CommitOptions>) {
    if (!this.isBusy) {
      this.props.onUpdateCommitOptions(this.props.repository, options)
    }
  }

  private onDescriptionFieldRef = (
    component: AutocompletingTextArea | null
  ) => {
    this.descriptionComponent = component
  }

  private onDescriptionTextAreaScroll = () => {
    this.descriptionTextAreaScrollDebounceId = null

    const elem = this.descriptionTextArea
    const descriptionObscured =
      elem !== null && elem.scrollTop + elem.offsetHeight < elem.scrollHeight

    if (this.state.descriptionObscured !== descriptionObscured) {
      this.setState({ descriptionObscured })
    }
  }

  private checkDescriptionScrollState = () => {
    if (this.descriptionTextAreaScrollDebounceId !== null) {
      cancelAnimationFrame(this.descriptionTextAreaScrollDebounceId)
    }
    this.descriptionTextAreaScrollDebounceId = requestAnimationFrame(
      this.onDescriptionTextAreaScroll
    )
  }

  private onDescriptionTextAreaRef = (elem: HTMLTextAreaElement | null) => {
    this.descriptionTextArea?.removeEventListener(
      'input',
      this.checkDescriptionScrollState
    )
    this.descriptionTextArea?.removeEventListener(
      'scroll',
      this.checkDescriptionScrollState
    )
    if (this.descriptionTextAreaScrollDebounceId !== null) {
      cancelAnimationFrame(this.descriptionTextAreaScrollDebounceId)
      this.descriptionTextAreaScrollDebounceId = null
    }
    elem?.addEventListener('input', this.checkDescriptionScrollState)
    elem?.addEventListener('scroll', this.checkDescriptionScrollState)
    this.descriptionTextArea = elem
  }

  private onSummaryInputRef = (elem: HTMLInputElement | null) => {
    this.summaryTextInput = elem
  }

  private onFocusContainerClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.defaultPrevented) {
      // Our description text area is styled to look like it's a big textarea
      // with buttons towards the bottom but it's not. It's a textarea inside of
      // a focus container (div) which is styled to look like a text area.
      // To maintain that illusion we need to focus the description text area
      // when the user clicks on the focus container but we don't want to
      // do that if the user clicked on one of the buttons in the action bar
      return
    }

    if (this.descriptionComponent) {
      this.descriptionComponent.focus()
    }
  }

  private toggleDescription = () => {
    this.setState(state => ({ isDescriptionOpen: !state.isDescriptionOpen }))
  }

  private closeDescription = () => {
    this.setState({ isDescriptionOpen: false })
  }

  /** Keep restored, generated, and amended commit bodies available for review. */
  private renderExistingDescription() {
    const { commitMessage, isDescriptionOpen } = this.state
    if (!commitMessage.description && !isDescriptionOpen) {
      return null
    }

    return (
      <div className="existing-commit-description">
        <HeroButton
          variant="ghost"
          className="link-button-component"
          onClick={this.toggleDescription}
        >
          查看说明
        </HeroButton>
        {isDescriptionOpen && (
          <HeroPopover.Content
            isOpen
            triggerRef={{ current: this.summaryGroupRef.current }}
            placement="top"
            containerPadding={10}
            onOpenChange={open => {
              if (!open) this.closeDescription()
            }}
            className="popover popover-component commit-message-overlay commit-description-overlay"
          >
            <HeroPopover.Arrow />
            <HeroPopover.Dialog className="popover-content">
              <Label className="text-area-component">
                {'提交说明'}
                <TextArea
                  rows={3}
                  value={commitMessage.description ?? ''}
                  onContextMenu={showEditMenu}
                  onChange={event => {
                    this.onDescriptionChanged(event.currentTarget.value)
                  }}
                />
              </Label>
              <HeroButton
                variant="secondary"
                className="button-component"
                onClick={this.closeDescription}
              >
                完成
              </HeroButton>
            </HeroPopover.Dialog>
          </HeroPopover.Content>
        )}
      </div>
    )
  }

  private renderActionBar() {
    const className = classNames('action-bar', {
      disabled: this.isBusy,
    })

    return (
      <div className={className}>
        {this.renderCommitOptionsButton()}
        {this.props.summaryOnly && this.renderExistingDescription()}
      </div>
    )
  }

  private renderAmendCommitNotice() {
    const { commitToAmend } = this.props

    if (commitToAmend !== null) {
      return (
        <CommitWarning icon={CommitWarningIcon.Information}>
          这些更改将修改你<strong>最近一次提交</strong>的内容。{' '}
          <HeroButton
            variant="ghost"
            className="link-button-component"
            onClick={this.props.onStopAmending}
          >
            停止修改
          </HeroButton>{' '}
          ，将这些更改作为新提交创建。
        </CommitWarning>
      )
    } else {
      return null
    }
  }

  private renderBranchProtectionsRepoRulesCommitWarning() {
    const {
      showNoWriteAccess,
      showBranchProtected,
      repoRulesInfo,
      aheadBehind,
      repository,
      branch,
    } = this.props

    const { repoRuleBranchNameFailures, repoRulesEnabled } = this.state

    // if one of these is not bypassable, then that failure message needs to be shown rather than
    // just displaying the first one in the if statement below
    type WarningToDisplay = 'publish' | 'commitSigning' | 'basic' | null
    const ruleEnforcementStatuses = new Map<
      Exclude<WarningToDisplay, null>,
      RepoRuleEnforced
    >()

    let repoRuleWarningToDisplay: WarningToDisplay = null

    if (repoRulesEnabled) {
      // has the current branch has been published?
      if (aheadBehind === null && branch !== null) {
        if (
          repoRulesInfo.creationRestricted === true ||
          repoRuleBranchNameFailures.status === 'fail'
        ) {
          ruleEnforcementStatuses.set('publish', true)
        } else if (
          repoRulesInfo.creationRestricted === 'bypass' ||
          repoRuleBranchNameFailures.status === 'bypass'
        ) {
          ruleEnforcementStatuses.set('publish', 'bypass')
        } else {
          ruleEnforcementStatuses.set('publish', false)
        }
      }

      ruleEnforcementStatuses.set(
        'commitSigning',
        repoRulesInfo.signedCommitsRequired
      )
      ruleEnforcementStatuses.set('basic', repoRulesInfo.basicCommitWarning)

      // grab the first error to display
      for (const status of ruleEnforcementStatuses) {
        if (status[1] === true) {
          repoRuleWarningToDisplay = status[0]
          break
        }
      }

      // if none errored, display the first bypassed
      if (repoRuleWarningToDisplay === null) {
        for (const status of ruleEnforcementStatuses) {
          if (status[1] === 'bypass') {
            repoRuleWarningToDisplay = status[0]
            break
          }
        }
      }
    }

    if (showNoWriteAccess) {
      return (
        <CommitWarning icon={CommitWarningIcon.Warning}>
          你没有 <strong>{repository.name}</strong> 的写入权限。要
          <HeroButton
            variant="ghost"
            className="link-button-component"
            onClick={this.props.onShowCreateForkDialog}
          >
            <ForkLabel />
          </HeroButton>
          此仓库吗？
        </CommitWarning>
      )
    } else if (showBranchProtected) {
      if (branch === null) {
        // If the branch is null that means we haven't loaded the tip yet or
        // we're on a detached head. We shouldn't ever end up here with
        // showBranchProtected being true without a branch but who knows
        // what fun and exciting edge cases the future might hold
        return null
      }

      return (
        <CommitWarning icon={CommitWarningIcon.Warning}>
          <strong>{branch}</strong> 是受保护分支。要
          <HeroButton
            variant="ghost"
            className="link-button-component"
            onClick={this.onSwitchBranch}
          >
            切换分支
          </HeroButton>
          吗？
        </CommitWarning>
      )
    } else if (repoRuleWarningToDisplay === 'publish') {
      const canBypass = ruleEnforcementStatuses.get('publish') === 'bypass'

      return (
        <CommitWarning
          icon={canBypass ? CommitWarningIcon.Warning : CommitWarningIcon.Error}
        >
          分支名 <strong>{branch}</strong> 不符合
          <RepoRulesetsForBranchLink
            repository={repository.gitHubRepository}
            branch={branch}
          >
            一项或多项规则
          </RepoRulesetsForBranchLink>
          ，因此{canBypass ? '可能' : '将'}无法发布
          {canBypass && '，但你可以绕过这些规则。请谨慎操作！'}
          {!canBypass && (
            <>
              。要
              <HeroButton
                variant="ghost"
                className="link-button-component"
                onClick={this.onSwitchBranch}
              >
                切换分支
              </HeroButton>
              吗？
            </>
          )}
        </CommitWarning>
      )
    } else if (repoRuleWarningToDisplay === 'commitSigning') {
      const canBypass = repoRulesInfo.signedCommitsRequired === 'bypass'

      return (
        <CommitWarning
          icon={canBypass ? CommitWarningIcon.Warning : CommitWarningIcon.Error}
        >
          <RepoRulesetsForBranchLink
            repository={repository.gitHubRepository}
            branch={branch}
          >
            一项或多项规则
          </RepoRulesetsForBranchLink>
          适用于分支 <strong>{branch}</strong>，并要求提交签名
          {canBypass && '，但你可以绕过这些规则。请谨慎操作！'}
          {!canBypass && '。'}
          <Link
            href="https://docs.github.com/authentication/managing-commit-signature-verification/signing-commits"
            className="link-button-component"
            onClick={openExternalLink}
          >
            详细了解提交签名。
          </Link>
        </CommitWarning>
      )
    } else if (repoRuleWarningToDisplay === 'basic') {
      const canBypass = repoRulesInfo.basicCommitWarning === 'bypass'

      return (
        <CommitWarning
          icon={canBypass ? CommitWarningIcon.Warning : CommitWarningIcon.Error}
        >
          <RepoRulesetsForBranchLink
            repository={repository.gitHubRepository}
            branch={branch}
          >
            一项或多项规则
          </RepoRulesetsForBranchLink>
          适用于分支 <strong>{branch}</strong>，并{canBypass ? '可能' : '将'}
          阻止推送
          {canBypass && '，但你可以绕过这些规则。请谨慎操作！'}
          {!canBypass && (
            <>
              。要
              <HeroButton
                variant="ghost"
                className="link-button-component"
                onClick={this.onSwitchBranch}
              >
                切换分支
              </HeroButton>
              吗？
            </>
          )}
        </CommitWarning>
      )
    } else {
      return null
    }
  }

  private renderRuleFailurePopover() {
    const { branch, repository } = this.props

    // the failure status is checked here separately from whether the popover is open. if the
    // user has it open but rules pass as they're typing, then keep the popover logic open
    // but just don't render it. as they keep typing, if the message fails again, then the
    // popover will open back up.
    if (
      !branch ||
      !repository.gitHubRepository ||
      !this.state.repoRulesEnabled ||
      this.state.repoRuleCommitMessageFailures.status === 'pass'
    ) {
      return
    }

    const header = '提交说明不符合规则'
    return (
      <HeroPopover.Content
        isOpen
        triggerRef={{ current: this.summaryTextInput }}
        placement="right"
        containerPadding={10}
        style={{ minHeight: 200 }}
        onOpenChange={open => {
          if (!open) this.closeRuleFailurePopover()
        }}
        className="popover popover-component commit-message-overlay"
      >
        <HeroPopover.Arrow />
        <HeroPopover.Dialog
          className="popover-content"
          {...controlAttributes({
            labelledby: 'commit-message-rule-failure-popover-header',
          })}
        >
          <h3 id="commit-message-rule-failure-popover-header">{header}</h3>

          <RepoRulesMetadataFailureList
            repository={repository.gitHubRepository}
            branch={branch}
            failures={this.state.repoRuleCommitMessageFailures}
            leadingText="此提交说明"
          />
        </HeroPopover.Dialog>
      </HeroPopover.Content>
    )
  }

  private toggleRuleFailurePopover = () => {
    this.setState({
      isRuleFailurePopoverOpen: !this.state.isRuleFailurePopoverOpen,
    })
  }

  private closeRuleFailurePopover = () => {
    this.setState({ isRuleFailurePopoverOpen: false })
  }

  private onSwitchBranch = () => {
    this.props.onShowFoldout({ type: FoldoutType.Branch })
  }

  private getButtonVerb() {
    const { commitToAmend, isCommitting } = this.props

    const isAmending = commitToAmend !== null

    if (isCommitting) {
      return isAmending ? '正在修改' : '正在提交'
    }

    return isAmending ? '修改' : '提交'
  }

  private getCommittingButtonText() {
    const { branch } = this.props
    const verb = this.getButtonVerb()

    if (branch === null) {
      return verb
    }

    /** N.B. For screen reader users, this string literal is important! This was
     * moved into a string literal because when it was JSX it was interpreted
     * as three separate strings "Verb" and "Count" and "to" and even tho
     * visually it was correctly adding spacings, for screen reader users it was
     * not and putting them all to together as one word. */
    const action = `${verb}${this.getFilesToBeCommittedButtonText()}到 `

    return (
      <>
        {action}
        <strong>{branch}</strong>
      </>
    )
  }

  private getFilesToBeCommittedButtonText() {
    const { filesToBeCommittedCount } = this.props

    if (
      filesToBeCommittedCount === undefined ||
      filesToBeCommittedCount === 0
    ) {
      return ''
    }

    return ` ${filesToBeCommittedCount} 个文件`
  }

  private getCommittingButtonTitle() {
    const { branch } = this.props
    const verb = this.getButtonVerb()

    if (branch === null) {
      return verb
    }

    return `${verb}到 ${branch}`
  }

  private getButtonText() {
    const { commitToAmend, commitButtonText } = this.props

    if (commitButtonText) {
      return commitButtonText
    }

    const isAmending = commitToAmend !== null
    return isAmending ? this.getButtonTitle() : this.getCommittingButtonText()
  }

  private getButtonTitle(): string {
    const { commitToAmend, commitButtonText } = this.props

    if (commitButtonText) {
      return commitButtonText
    }

    const isAmending = commitToAmend !== null
    return isAmending
      ? `${this.getButtonVerb()}上次提交`
      : this.getCommittingButtonTitle()
  }

  private getButtonTooltip(buttonEnabled: boolean) {
    if (buttonEnabled) {
      return this.getButtonTitle()
    }

    const isSummaryBlank = isEmptyOrWhitespace(this.summaryOrPlaceholder)
    if (isSummaryBlank) {
      return '必须填写提交摘要才能提交'
    } else if (
      !this.props.anyFilesSelected &&
      this.props.anyFilesAvailable &&
      !this.props.allowEmptyCommit
    ) {
      return '选择一个或多个文件以进行提交'
    } else if (this.props.isCommitting) {
      return '正在提交更改…'
    }

    return undefined
  }

  private renderManualCommitButtonContent = () => {
    return (
      <>
        {this.props.isCommitting && <Spinner size="sm" color="current" />}
        {this.getButtonText()}
      </>
    )
  }

  private isManualCommitButtonEnabled() {
    const isSummaryBlank = isEmptyOrWhitespace(this.summaryOrPlaceholder)
    return (
      (this.canCommit() || this.canAmend()) &&
      !isSummaryBlank &&
      !this.isBusy &&
      this.props.repositoryMutationBlocked !== true
    )
  }

  private renderSubmitButton() {
    const buttonEnabled = this.isManualCommitButtonEnabled()
    const tooltip = this.getButtonTooltip(buttonEnabled)

    return (
      <Tooltip delay={400} isDisabled={!tooltip}>
        <HeroButton
          variant="primary"
          className="button-component commit-button"
          type="submit"
          isDisabled={!buttonEnabled}
          render={props => <button {...props} onClickCapture={this.onSubmit} />}
          {...controlAttributes({
            describedby: this.props.submitButtonAriaDescribedBy,
          })}
        >
          {this.renderManualCommitButtonContent()}
        </HeroButton>
        <Tooltip.Content>{tooltip}</Tooltip.Content>
      </Tooltip>
    )
  }

  private renderSummaryLengthHint(): React.JSX.Element | null {
    const hint = this.props.summaryOnly
      ? '请用一句话概括这次更改。'
      : '请将其他信息填写在说明字段中。'
    return (
      <HeroPopover>
        <HeroButton
          variant="ghost"
          className="toggletip length-hint"
          {...controlAttributes({ label: '查看摘要长度提示' })}
        >
          <Octicon symbol={octicons.lightBulb} />
        </HeroButton>
        <HeroPopover.Content className="length-hint-tooltip">
          <HeroPopover.Dialog>
            <>
              <div className="title">好的提交摘要应少于 50 个字符</div>
              <div className="description">{hint}</div>
            </>
          </HeroPopover.Dialog>
        </HeroPopover.Content>
      </HeroPopover>
    )
  }

  private renderRepoRuleCommitMessageFailureHint(): React.JSX.Element | null {
    // enableRepoRules FF is checked before this method

    if (this.state.repoRuleCommitMessageFailures.status === 'pass') {
      return null
    }

    const canBypass =
      this.state.repoRuleCommitMessageFailures.status === 'bypass'

    let ariaLabelPrefix: string
    let bypassMessage = ''
    if (canBypass) {
      ariaLabelPrefix = 'Warning'
      bypassMessage = ', but you can bypass them'
    } else {
      ariaLabelPrefix = 'Error'
    }

    return (
      <HeroButton
        variant="ghost"
        size="sm"
        id="commit-message-failure-hint"
        className="commit-message-failure-hint button-component"
        aria-label={`${ariaLabelPrefix}: Commit message fails repository rules${bypassMessage}. View details.`}
        aria-haspopup="dialog"
        aria-expanded={this.state.isRuleFailurePopoverOpen}
        onClick={this.toggleRuleFailurePopover}
      >
        <Octicon
          symbol={canBypass ? octicons.alert : octicons.stop}
          className={canBypass ? 'warning-icon' : 'error-icon'}
        />
      </HeroButton>
    )
  }

  private renderCommitProgress() {
    const { isCommitting, hookProgress, onShowCommitProgress } = this.props
    if (!isCommitting || !hookProgress) {
      return null
    }

    const { status, hookName } = hookProgress

    const text =
      hookName === 'pre-auto-gc' && status === 'finished'
        ? '正在优化仓库…'
        : status === 'started'
          ? `正在运行 ${hookName} 钩子…`
          : status === 'finished'
            ? `${hookName} 钩子已运行完毕`
            : status === 'failed'
              ? `${hookName} 钩子运行失败`
              : assertNever(status, `Unknown hook status: ${status}`)

    const cn = classNames('commit-progress', {
      'with-button': onShowCommitProgress !== undefined,
    })
    return (
      <div className={cn}>
        <div className="description">{text}</div>
        {onShowCommitProgress && (
          <Tooltip delay={400}>
            <HeroButton
              variant="secondary"
              className="button-component"
              onClick={onShowCommitProgress}
            >
              <Octicon symbol={octicons.terminal} />
            </HeroButton>
            <Tooltip.Content>查看提交进度</Tooltip.Content>
          </Tooltip>
        )}
      </div>
    )
  }

  public render() {
    const descriptionClassName = classNames('description-field', {
      'with-overflow': this.state.descriptionObscured,
    })

    const showRepoRuleCommitMessageFailureHint =
      this.state.repoRulesEnabled &&
      this.state.repoRuleCommitMessageFailures.status !== 'pass'

    const showSummaryLengthHint =
      this.props.showCommitLengthWarning &&
      !showRepoRuleCommitMessageFailureHint &&
      this.state.commitMessage.summary.length > IdealSummaryLength

    const summaryClassName = classNames('summary', {
      'with-trailing-icon':
        showRepoRuleCommitMessageFailureHint || showSummaryLengthHint,
    })
    const summaryInputClassName = classNames('summary-field', 'nudge-arrow', {
      'nudge-arrow-left': this.props.shouldNudge === true,
    })

    const ariaDescribedBy = showRepoRuleCommitMessageFailureHint
      ? this.COMMIT_MSG_ERROR_BTN_ID
      : undefined

    const { placeholder, commitSpellcheckEnabled } = this.props

    return (
      <div
        role="group"
        aria-label="创建提交"
        className="commit-message-component with-action-bar"
        ref={this.wrapperRef}
      >
        <div className="manual-commit-fields">
          <div className={summaryClassName} ref={this.summaryGroupRef}>
            {this.renderAvatar()}

            <AutocompletingInput
              required
              label={this.props.showInputLabels === true ? '摘要' : undefined}
              screenReaderLabel="提交摘要"
              className={summaryInputClassName}
              placeholder={placeholder}
              value={this.state.commitMessage.summary}
              onValueChanged={this.onSummaryChanged}
              onElementRef={this.onSummaryInputRef}
              autocompletionProviders={this.props.autocompletionProviders}
              aria-describedby={ariaDescribedBy}
              onContextMenu={this.onAutocompletingInputContextMenu}
              readOnly={this.isBusy}
              spellcheck={commitSpellcheckEnabled}
            />
            {showRepoRuleCommitMessageFailureHint &&
              this.renderRepoRuleCommitMessageFailureHint()}
            {showSummaryLengthHint && this.renderSummaryLengthHint()}
          </div>

          {this.state.isRuleFailurePopoverOpen &&
            this.renderRuleFailurePopover()}

          {this.props.summaryOnly ? (
            <div className="compact-commit-actions">
              {this.renderActionBar()}
            </div>
          ) : (
            <>
              {this.props.showInputLabels === true && (
                <Label htmlFor="commit-message-description">说明</Label>
              )}
              <Surface
                className="focus-container description-focus-container"
                onClick={this.onFocusContainerClick}
                onMouseDown={preserveChildFocus}
              >
                <AutocompletingTextArea
                  inputId="commit-message-description"
                  className={descriptionClassName}
                  screenReaderLabel={
                    this.props.showInputLabels !== true ? '提交说明' : undefined
                  }
                  placeholder="说明"
                  value={this.state.commitMessage.description || ''}
                  onValueChanged={this.onDescriptionChanged}
                  autocompletionProviders={this.props.autocompletionProviders}
                  aria-describedby={ariaDescribedBy}
                  ref={this.onDescriptionFieldRef}
                  onElementRef={this.onDescriptionTextAreaRef}
                  onContextMenu={this.onAutocompletingInputContextMenu}
                  readOnly={this.isBusy}
                  spellcheck={commitSpellcheckEnabled}
                />
                {this.renderActionBar()}
              </Surface>
            </>
          )}
        </div>

        {this.renderAmendCommitNotice()}
        {this.renderBranchProtectionsRepoRulesCommitWarning()}

        {this.renderSubmitButton()}
        {this.renderCommitProgress()}
        <span className="sr-only" aria-live="polite" aria-atomic="true">
          {this.state.isCommittingStatusMessage}
        </span>
      </div>
    )
  }
}

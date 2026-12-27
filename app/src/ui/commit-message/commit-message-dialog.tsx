import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { Button } from '../lib/antd-ui/button'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { Modal } from '../lib/antd-ui/modal'
import * as React from 'react'
import { Dispatcher } from '../dispatcher'
import {
  isRepositoryWithGitHubRepository,
  Repository,
} from '../../models/repository'

import { ICommitContext } from '../../models/commit'
import { CommitIdentity } from '../../models/commit-identity'
import { ICommitMessage } from '../../models/commit-message'
import { IAutocompletionProvider } from '../autocompletion'
import { Author, UnknownAuthor } from '../../models/author'
import { CommitMessage } from '../changes/commit-message'
import noop from 'lodash/noop'
import { Popup } from '../../models/popup'
import { CommitOptions, Foldout } from '../../lib/app-state'
import { Account } from '../../models/account'
import { RepoRulesInfo } from '../../models/repo-rules'
import { IAheadBehind } from '../../models/branch'
import { CommitIdentityMode } from '../../lib/managed-commit-identity'

interface ICommitMessageDialogProps {
  readonly commitIdentityMode?: CommitIdentityMode
  /**
   * A list of autocompletion providers that should be enabled for this input.
   */
  readonly autocompletionProviders: ReadonlyArray<IAutocompletionProvider<any>>

  /**
   * The branch that will be modified by the commit
   */
  readonly branch: string | null

  /** Existing attribution restored from the original commits. */
  readonly coAuthors: ReadonlyArray<Author>

  /**
   * The name and email that will be used for the author info when committing
   * barring any race where user.name/user.email is updated between us reading
   * it and a commit being made (ie we don't currently use this value explicitly
   * when committing)
   */
  readonly commitAuthor: CommitIdentity | null

  /** The commit message for a work-in-progress commit. */
  readonly commitMessage: ICommitMessage | null

  /**
   * Whether or not the app should use spell check on commit summary and description
   */
  readonly commitSpellcheckEnabled: boolean

  readonly showCommitLengthWarning: boolean

  /** Text for the ok button */
  readonly dialogButtonText: string

  /** The title to be displayed in the dialog */
  readonly dialogTitle: string

  /** The application dispatcher */
  readonly dispatcher: Dispatcher

  /** Whether to prepopulate the commit summary with the placeholder or summary*/
  readonly prepopulateCommitSummary: boolean

  /** The current repository to commit against. */
  readonly repository: Repository

  /** Whether to warn the user that they are on a protected branch. */
  readonly showBranchProtected: boolean

  /** Repository rules that apply to the branch. */
  readonly repoRulesInfo: RepoRulesInfo

  readonly aheadBehind: IAheadBehind | null

  /** Whether to warn the user that they don't have write access */
  readonly showNoWriteAccess: boolean

  /** Method to run when dialog is dismissed */
  readonly onDismissed: () => void

  /** Method to run when dialog is submitted */
  readonly onSubmitCommitMessage: (context: ICommitContext) => Promise<boolean>

  readonly repositoryAccount: Account | null
  readonly accounts: ReadonlyArray<Account>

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
   * options context menu. Defaults to false since CommitMessageDialog is
   * currently only used for squash commits where empty commits are not
   * applicable.
   */
  readonly showAllowEmptyCommitOption?: boolean

  /** Callback to set commit options for the given repository */
  readonly onUpdateCommitOptions: (
    repository: Repository,
    options: Partial<CommitOptions>
  ) => void
}

export class CommitMessageDialog extends React.Component<ICommitMessageDialogProps> {
  public render() {
    return (
      <ModalHost
        id="commit-message-dialog"
        onDismissed={this.props.onDismissed}
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                {this.props.dialogTitle}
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
                <Modal.Body className="dialog-content">
                  <CommitMessage
                    commitIdentityMode={this.props.commitIdentityMode}
                    showInputLabels
                    branch={this.props.branch}
                    mostRecentLocalCommit={null}
                    commitAuthor={this.props.commitAuthor}
                    isShowingModal
                    isShowingFoldout={false}
                    commitButtonText={this.props.dialogButtonText}
                    commitToAmend={null}
                    repository={this.props.repository}
                    commitMessage={this.props.commitMessage}
                    focusCommitMessage={false}
                    autocompletionProviders={this.props.autocompletionProviders}
                    coAuthors={this.props.coAuthors}
                    placeholder=""
                    prepopulateCommitSummary={
                      this.props.prepopulateCommitSummary
                    }
                    key={this.props.repository.id}
                    showBranchProtected={this.props.showBranchProtected}
                    repoRulesInfo={this.props.repoRulesInfo}
                    aheadBehind={this.props.aheadBehind}
                    showNoWriteAccess={this.props.showNoWriteAccess}
                    commitSpellcheckEnabled={this.props.commitSpellcheckEnabled}
                    showCommitLengthWarning={this.props.showCommitLengthWarning}
                    onConfirmCommitWithUnknownCoAuthors={
                      this.onConfirmCommitWithUnknownCoAuthors
                    }
                    onCreateCommit={this.props.onSubmitCommitMessage}
                    anyFilesAvailable
                    anyFilesSelected
                    onCommitMessageFocusSet={noop}
                    onRefreshAuthor={this.onRefreshAuthor}
                    onUpdateCommitEmail={this.onUpdateCommitEmail}
                    onShowPopup={this.onShowPopup}
                    onShowFoldout={this.onShowFoldout}
                    onCommitSpellcheckEnabledChanged={
                      this.onCommitSpellcheckEnabledChanged
                    }
                    repositoryAccount={this.props.repositoryAccount}
                    onStopAmending={this.onStopAmending}
                    onShowCreateForkDialog={this.onShowCreateForkDialog}
                    accounts={this.props.accounts}
                    isCommitting={false}
                    hookProgress={null}
                    onShowCommitProgress={undefined}
                    skipCommitHooks={this.props.skipCommitHooks}
                    signOffCommits={this.props.signOffCommits}
                    allowEmptyCommit={this.props.allowEmptyCommit}
                    showAllowEmptyCommitOption={
                      this.props.showAllowEmptyCommitOption ?? false
                    }
                    onUpdateCommitOptions={this.props.onUpdateCommitOptions}
                  />
                </Modal.Body>
              </Fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private onConfirmCommitWithUnknownCoAuthors = (
    coAuthors: ReadonlyArray<UnknownAuthor>,
    onCommitAnyway: () => void
  ) => {
    const { dispatcher } = this.props
    dispatcher.showUnknownAuthorsCommitWarning(coAuthors, onCommitAnyway)
  }

  private onRefreshAuthor = () =>
    this.props.dispatcher.refreshAuthor(this.props.repository)

  private onUpdateCommitEmail = (email: string) =>
    this.props.dispatcher.updateCommitEmail(this.props.repository, email)

  private onShowPopup = (p: Popup) => this.props.dispatcher.showPopup(p)
  private onShowFoldout = (f: Foldout) => this.props.dispatcher.showFoldout(f)

  private onCommitSpellcheckEnabledChanged = (enabled: boolean) =>
    this.props.dispatcher.setCommitSpellcheckEnabled(enabled)

  private onStopAmending = () =>
    this.props.dispatcher.stopAmendingRepository(this.props.repository)

  private onShowCreateForkDialog = () => {
    if (isRepositoryWithGitHubRepository(this.props.repository)) {
      this.props.dispatcher.showCreateForkDialog(this.props.repository)
    }
  }
}

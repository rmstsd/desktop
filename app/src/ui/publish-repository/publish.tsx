import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { x as closeIcon } from '../octicons/octicons.generated'
import { Spinner } from '../lib/antd-ui/spinner'

import { Alert } from '../lib/antd-ui/alert'
import { stop as stopIcon } from '../octicons/octicons.generated'
import { Octicon } from '../octicons'
import { Modal } from '../lib/antd-ui/modal'
import { Button } from '../lib/antd-ui/button'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import * as React from 'react'
import { PublishRepository } from './publish-repository'
import { Dispatcher } from '../dispatcher'
import { Account, isDotComAccount, isSameAccount } from '../../models/account'
import {
  Repository,
  getRepositoryAccountIdentity,
} from '../../models/repository'

import { getGitDescription } from '../../lib/git'
import {
  RepositoryPublicationSettings,
  PublishSettingsType,
} from '../../models/publish-settings'

import { SignInResult } from '../../lib/stores/sign-in-store'

interface IPublishProps {
  readonly dispatcher: Dispatcher

  /** The repository being published. */
  readonly repository: Repository

  /** The signed in accounts. */
  readonly accounts: ReadonlyArray<Account>

  /** The function to call when the dialog should be dismissed. */
  readonly onDismissed: () => void
}

interface IPublishState {
  /** The settings for publishing the repository. */
  readonly settings: RepositoryPublicationSettings

  /**
   * An error which, if present, is presented to the
   * user in close proximity to the actions or input fields
   * related to the current step.
   */
  readonly error: Error | null

  /**
   * The account the user chose (or which was chosen for them) to publish
   * with. See `getSelectedAccount` for the account actually used.
   */
  readonly selectedAccount: Account | null

  /** Is the repository currently being published? */
  readonly publishing: boolean
}

/**
 * The signed-in account assigned to the repository, if any.
 *
 * A repository whose remote has been removed keeps its account assignment, and
 * a new repository can be assigned an account before it's published, so
 * publishing starts out with that account selected.
 */
function getAssignedAccount(
  repository: Repository,
  accounts: ReadonlyArray<Account>
): Account | null {
  const assigned = getRepositoryAccountIdentity(repository)
  if (assigned === null) {
    return null
  }
  return accounts.find(a => isSameAccount(a, assigned)) ?? null
}

/**
 * The account to publish with: the chosen account while it's still signed
 * in, otherwise the only signed-in account. Returns null when the user has to
 * choose between several accounts.
 */
function resolveSelectedAccount(
  selectedAccount: Account | null,
  accounts: ReadonlyArray<Account>
): Account | null {
  const selected = accounts.find(a => isSameAccount(a, selectedAccount))
  if (selected !== undefined) {
    return selected
  }
  return accounts.length === 1 ? accounts[0] : null
}

function getSettingsKind(account: Account | null) {
  return account === null || isDotComAccount(account)
    ? PublishSettingsType.dotcom
    : PublishSettingsType.enterprise
}

/**
 * The Publish component.
 */
export class Publish extends React.Component<IPublishProps, IPublishState> {
  private mounted = false

  public constructor(props: IPublishProps) {
    super(props)

    const selectedAccount =
      getAssignedAccount(props.repository, props.accounts) ??
      resolveSelectedAccount(null, props.accounts)

    this.state = {
      settings: {
        kind: getSettingsKind(selectedAccount),
        name: props.repository.name,
        description: '',
        private: true,
        org: null,
      },
      error: null,
      selectedAccount,
      publishing: false,
    }
  }

  public render() {
    return (
      <ModalHost
        className="publish-repository-dialog"
        id="publish-repository"
        onDismissed={this.props.onDismissed}
        onSubmit={this.publishRepository}
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                发布仓库
              </Modal.Heading>
              {this.state.publishing && <Spinner className="icon" size="sm" />}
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
              <Fieldset
                render={props => (
                  <fieldset {...props} disabled={this.state.publishing} />
                )}
              >
                {this.state.error ? (
                  <Alert
                    status="danger"
                    className="dialog-banner dialog-error"
                    role="alert"
                  >
                    <Octicon symbol={stopIcon} />
                    <Alert.Content>{this.state.error.message}</Alert.Content>
                  </Alert>
                ) : null}

                {this.renderContent()}
                {this.renderFooter()}
              </Fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  public async componentDidMount() {
    this.mounted = true

    try {
      const description = await getGitDescription(this.props.repository.path)
      if (this.mounted) {
        this.setState(({ settings }) => ({
          settings: { ...settings, description },
        }))
      }
    } catch (error) {
      log.warn(`Couldn't get the repository's description`, error)
    }
  }

  public componentDidUpdate(
    prevProps: IPublishProps,
    prevState: IPublishState
  ) {
    const previous = resolveSelectedAccount(
      prevState.selectedAccount,
      prevProps.accounts
    )
    const current = this.getSelectedAccount()

    // Organizations belong to an account, so start over when it changes.
    const changed =
      previous === null ? current !== null : !isSameAccount(previous, current)
    if (changed) {
      this.setState(({ settings }) => ({
        settings: { ...settings, kind: getSettingsKind(current), org: null },
      }))
    }
  }

  public componentWillUnmount() {
    this.mounted = false
  }

  private getSelectedAccount() {
    return resolveSelectedAccount(
      this.state.selectedAccount,
      this.props.accounts
    )
  }

  private renderContent() {
    if (this.props.accounts.length === 0) {
      return (
        <Modal.Body className="dialog-content">
          {this.renderSignIn()}
        </Modal.Body>
      )
    }

    return (
      <PublishRepository
        account={this.getSelectedAccount()}
        accounts={this.props.accounts}
        settings={this.state.settings}
        onSettingsChanged={this.onSettingsChanged}
        onSelectedAccountChanged={this.onSelectedAccountChanged}
      />
    )
  }

  private onSelectedAccountChanged = (account: Account) => {
    this.setState({ selectedAccount: account })
  }

  private onSettingsChanged = (settings: RepositoryPublicationSettings) => {
    this.setState({ settings })
  }

  private renderSignIn() {
    return (
      <>
        <div className="row-component call-to-action publish-github-sign-in">
          <div className="publish-github-sign-in-prompt">请登录 GitHub.com 账户以发布仓库。</div>
          <Button
            variant="primary"
            className="button-component action-button"
            onPress={this.signInDotCom}
          >
            登录
          </Button>
        </div>
        <div className="row-component sign-in-enterprise publish-enterprise-sign-in">
          <Button
            variant="ghost"
            className="link-button-component"
            onClick={this.signInEnterprise}
          >
            登录 GitHub Enterprise
          </Button>
        </div>
      </>
    )
  }

  private renderFooter() {
    if (this.props.accounts.length === 0) {
      return null
    }

    const disabled =
      !this.state.settings.name.length || this.getSelectedAccount() === null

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
            isDisabled={disabled}
          >
            发布仓库
          </Button>
        </ButtonGroup>
      </Modal.Footer>
    )
  }

  /** Select the account the user signed in to from this dialog. */
  private onSignInResult = (result: SignInResult) => {
    if (result.kind === 'success' && this.mounted) {
      this.setState({ selectedAccount: result.account })
    }
  }

  private signInDotCom = () => {
    this.props.dispatcher.showDotComSignInDialog(this.onSignInResult)
  }

  private signInEnterprise = () => {
    this.props.dispatcher.showEnterpriseSignInDialog(
      undefined,
      this.onSignInResult
    )
  }

  private publishRepository = async () => {
    const account = this.getSelectedAccount()
    if (account === null) {
      return
    }

    this.setState({ error: null, publishing: true })

    const { settings } = this.state

    try {
      await this.props.dispatcher.publishRepository(
        this.props.repository,
        settings.name,
        settings.description,
        settings.private,
        account,
        settings.org
      )

      this.props.onDismissed()
    } catch (e) {
      this.setState({ error: e, publishing: false })
    }
  }
}

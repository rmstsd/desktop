import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { Modal } from '../lib/antd-ui/modal'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button as HeroButton } from '../lib/antd-ui/button'
import * as React from 'react'
import memoizeOne from 'memoize-one'
import { SignInResult } from '../../lib/stores/sign-in-store'
import {
  Account,
  getFriendlyEndpoint,
  isSameAccount,
} from '../../models/account'
import { PopupType } from '../../models/popup'
import {
  RepositoryWithGitHubRepository,
  getRepositoryAccountIdentity,
} from '../../models/repository'
import { AccountPicker } from '../account-picker'

import { Dispatcher } from '../dispatcher'

interface IRepositoryAccountDialogProps {
  readonly repository: RepositoryWithGitHubRepository
  readonly accounts: ReadonlyArray<Account>
  readonly dispatcher: Dispatcher
  readonly onComplete: (account: Account | undefined) => void
  readonly onDismissed: () => void
}

interface IRepositoryAccountDialogState {
  readonly choosingAnotherAccount: boolean
  readonly selectedAccount: Account | null
}

/** Requests an identity for a repository without persisting the choice. */
export class RepositoryAccountDialog extends React.Component<
  IRepositoryAccountDialogProps,
  IRepositoryAccountDialogState
> {
  private getEndpointAccounts = memoizeOne(
    (accounts: ReadonlyArray<Account>, endpoint: string) =>
      accounts.filter(a => a.endpoint === endpoint)
  )

  public constructor(props: IRepositoryAccountDialogProps) {
    super(props)
    this.state = {
      choosingAnotherAccount: false,
      selectedAccount: null,
    }
  }

  private get endpoint() {
    return this.props.repository.gitHubRepository.endpoint
  }

  private get accounts() {
    return this.getEndpointAccounts(this.props.accounts, this.endpoint)
  }

  private get requiresSignIn() {
    const identity = getRepositoryAccountIdentity(this.props.repository)
    return (
      !this.state.choosingAnotherAccount &&
      identity !== null &&
      !this.props.accounts.some(a => isSameAccount(a, identity))
    )
  }

  private complete = (account: Account | undefined) => {
    this.props.onComplete(account)
    this.props.onDismissed()
  }

  private onDismissed = () => this.complete(undefined)

  private onChooseAnotherAccount = () => {
    this.setState({ choosingAnotherAccount: true })
  }

  private onSelectedAccountChanged = (selectedAccount: Account) => {
    this.setState({ selectedAccount })
  }

  private onAssignedAccountSignInResult = (result: SignInResult) => {
    if (result.kind !== 'success') {
      return
    }

    this.props.dispatcher.closePopup(PopupType.SignIn)
    if (
      isSameAccount(
        result.account,
        getRepositoryAccountIdentity(this.props.repository)
      )
    ) {
      this.complete(result.account)
    }
  }

  private onSubmit = () => {
    const { dispatcher, repository } = this.props
    if (this.requiresSignIn) {
      if (repository.login !== null) {
        dispatcher.showAccountSignInDialog(
          this.endpoint,
          repository.login,
          this.onAssignedAccountSignInResult
        )
      }
    } else if (this.state.selectedAccount !== null) {
      this.complete(this.state.selectedAccount)
    }
  }

  private renderRequiresSignIn(friendlyEndpoint: string) {
    return (
      <>
        <p>
          仓库 {this.props.repository.name} 已关联 {friendlyEndpoint} 上的账户 @
          {this.props.repository.login}。请登录以继续使用此账户。
        </p>
        {this.accounts.length > 0 && (
          <HeroButton
            variant="secondary"
            className="button-component"
            onClick={this.onChooseAnotherAccount}
          >
            选择其他账户
          </HeroButton>
        )}
      </>
    )
  }

  private renderChooseAccount(friendlyEndpoint: string) {
    return (
      <>
        <p>
          请为 {friendlyEndpoint} 上的仓库 {this.props.repository.name}{' '}
          选择账户，用于发送 GitHub API 请求和完成 HTTPS
          身份验证。此操作不会更改你的 Git 作者姓名或邮箱。
        </p>
        <AccountPicker
          accounts={this.accounts}
          selectedAccount={this.state.selectedAccount}
          onSelectedAccountChanged={this.onSelectedAccountChanged}
          openButtonClassName="dialog-preferred-focus"
        />
      </>
    )
  }

  public render() {
    const requiresSignIn = this.requiresSignIn
    const friendlyEndpoint = getFriendlyEndpoint(this.endpoint)
    return (
      <ModalHost
        id="repository-account"
        onDismissed={this.onDismissed}
        onSubmit={this.onSubmit}
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                仓库账户
              </Modal.Heading>
              <HeroButton
                variant="ghost"
                size="sm"
                className="close"
                onPress={dismiss}
              >
                <span className="sr-only">关闭</span>
                <Octicon symbol={closeIcon} />
              </HeroButton>
            </Modal.Header>
            <Form onSubmit={submit} onReset={dismiss}>
              <Fieldset>
                <Modal.Body className="dialog-content">
                  {requiresSignIn
                    ? this.renderRequiresSignIn(friendlyEndpoint)
                    : this.renderChooseAccount(friendlyEndpoint)}
                </Modal.Body>
                <Modal.Footer className="dialog-footer">
                  <ButtonGroup className="button-group">
                    <HeroButton
                      variant="secondary"
                      className="button-component"
                      type="reset"
                    >
                      取消
                    </HeroButton>
                    <HeroButton
                      variant="primary"
                      className="button-component"
                      type="submit"
                      isDisabled={
                        !requiresSignIn && this.state.selectedAccount === null
                      }
                    >
                      {requiresSignIn ? '登录' : '使用此账户'}
                    </HeroButton>
                  </ButtonGroup>
                </Modal.Footer>
              </Fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }
}

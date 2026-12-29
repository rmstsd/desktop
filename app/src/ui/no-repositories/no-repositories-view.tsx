import * as React from 'react'
import { Button, Flex, Typography } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import { UiView } from '../ui-view'

import { Octicon, OcticonSymbol } from '../octicons'
import * as octicons from '../octicons/octicons.generated'
import { IAccountRepositories } from '../../lib/stores/api-repositories-store'
import { Account, accountEquals } from '../../models/account'
import { CloneableRepositoryFilterList } from '../clone-repository/cloneable-repository-filter-list'
import { IAPIRepository } from '../../lib/api'
import { ClickSource } from '../lib/list'
import { AccountPicker } from '../account-picker'

interface INoRepositoriesProps {
  /** A function to call when the user chooses to create a repository. */
  readonly onCreate: () => void

  /** A function to call when the user chooses to clone a repository. */
  readonly onClone: (cloneURL?: string) => void

  /** A function to call when the user chooses to add a local repository. */
  readonly onAdd: () => void

  /** Called when the user chooses to create a tutorial repository */
  readonly onCreateTutorialRepository: () => void

  /** Called when the user chooses to resume a tutorial repository */
  readonly onResumeTutorialRepository: () => void

  /** true if tutorial is in paused state. */
  readonly tutorialPaused: boolean

  readonly accounts: ReadonlyArray<Account>

  /**
   * A map keyed on a user account (GitHub.com or GitHub Enterprise)
   * containing an object with repositories that the authenticated
   * user has explicit permission (:read, :write, or :admin) to access
   * as well as information about whether the list of repositories
   * is currently being loaded or not.
   *
   * If a currently signed in account is missing from the map that
   * means that the list of accessible repositories has not yet been
   * loaded. An entry for an account with an empty list of repositories
   * means that no accessible repositories was found for the account.
   *
   * See the ApiRepositoriesStore for more details on loading repositories
   */
  readonly apiRepositories: ReadonlyMap<Account, IAccountRepositories>

  /**
   * Called when the user requests a refresh of the repositories
   * available for cloning.
   */
  readonly onRefreshRepositories: (account: Account) => void
}
interface INoRepositoriesState {
  readonly selectedAccount: Account | undefined
  /**
   * The currently selected repository (if any)
   */
  readonly selectedRepository: IAPIRepository | null
  /**
   * The current filter text in the GitHub.com clone tab
   */
  readonly filterText: string
}

/**
 * The "No Repositories" view. This is shown when the user hasn't added any
 * repositories to the app.
 */
export class NoRepositoriesView extends React.Component<
  INoRepositoriesProps,
  INoRepositoriesState
> {
  private get selectedAccount() {
    return this.state.selectedAccount ?? this.props.accounts.at(0)
  }

  public constructor(props: INoRepositoriesProps) {
    super(props)

    this.state = {
      selectedRepository: null,
      selectedAccount: props.accounts.at(0),
      filterText: '',
    }
  }

  public render() {
    return (
      <UiView className="no-repositories-view" id="no-repositories">
        <section
          style={{
            marginBlock: 'auto',
            flex: this.isUserSignedIn() ? undefined : 'none',
          }}
        >
          <Flex
            className="no-repositories-intro"
            vertical={true}
            align="center"
            gap={token.marginXS}
            style={{ marginBottom: token.marginLG }}
          >
            <Octicon
              symbol={octicons.markGithub}
              height={token.controlHeightLG}
            />
            <Typography.Title level={2} style={{ margin: 0 }}>
              开始使用 GitHub Desktop
            </Typography.Title>
            <Typography.Text type="secondary">
              添加已有仓库，或从一个新项目开始。
            </Typography.Text>
          </Flex>

          <div className="content no-repositories-content">
            {this.renderRepositoryList()}
            {this.renderGetStartedActions()}
          </div>
        </section>
      </UiView>
    )
  }

  public componentDidMount() {
    if (this.state.selectedAccount) {
      this.ensureRepositoriesForAccount(this.state.selectedAccount)
    }
  }

  public componentDidUpdate(
    prevProps: INoRepositoriesProps,
    prevState: INoRepositoriesState
  ) {
    if (prevProps.accounts !== this.props.accounts) {
      const currentlySelectedAccount = this.state.selectedAccount
      const newSelectedAccount =
        (currentlySelectedAccount
          ? this.props.accounts.find(a =>
              accountEquals(a, currentlySelectedAccount)
            )
          : undefined) ?? this.props.accounts.at(0)

      if (currentlySelectedAccount !== newSelectedAccount) {
        this.setState({ selectedAccount: newSelectedAccount })
        this.ensureRepositoriesForAccount(this.state.selectedAccount)
      }
    }
  }

  private ensureRepositoriesForAccount(account: Account | undefined) {
    if (account) {
      const accountState = this.props.apiRepositories.get(account)

      if (accountState === undefined) {
        this.props.onRefreshRepositories(account)
      }
    }
  }

  private isUserSignedIn() {
    return this.props.accounts.length > 0
  }

  private renderRepositoryList() {
    const account = this.selectedAccount

    if (!account) {
      // not signed in to any accounts
      return null
    }

    const accountState = this.props.apiRepositories.get(account)

    return (
      <div
        className="content-pane repository-list no-repositories-account-list"
        style={{
          background: token.colorBgLayout,
          borderRadius: token.borderRadiusLG,
          border: 'none',
        }}
      >
        {this.renderAccountPicker()}
        {this.renderAccountRepositoryList(account, accountState)}
      </div>
    )
  }

  private renderAccountPicker() {
    const { accounts } = this.props
    const selectedAccount = this.selectedAccount
    if (accounts.length < 2 || !selectedAccount) {
      return null
    }

    return (
      <AccountPicker
        accounts={accounts}
        selectedAccount={selectedAccount}
        onSelectedAccountChanged={this.onSelectedAccountChanged}
      />
    )
  }

  private onSelectedAccountChanged = (selectedAccount: Account) => {
    this.setState({ selectedAccount })
    this.ensureRepositoriesForAccount(selectedAccount)
  }

  private renderAccountRepositoryList(
    account: Account,
    accountState: IAccountRepositories | undefined
  ) {
    const loading = accountState === undefined ? true : accountState.loading

    const repositories =
      accountState === undefined ? null : accountState.repositories

    const selectedItem = this.state.selectedRepository

    return (
      <>
        <CloneableRepositoryFilterList
          account={account}
          selectedItem={selectedItem}
          filterText={this.state.filterText}
          onRefreshRepositories={this.props.onRefreshRepositories}
          loading={loading}
          repositories={repositories}
          onSelectionChanged={this.onSelectionChanged}
          onFilterTextChanged={this.onFilterTextChanged}
          onItemClicked={this.onItemClicked}
        />
        {this.renderCloneSelectedRepositoryButton(selectedItem)}
      </>
    )
  }

  private onItemClicked = (repository: IAPIRepository, source: ClickSource) => {
    if (source.kind === 'keyboard' && source.event.key === 'Enter') {
      this.onCloneSelectedRepository()
    }
  }

  private renderCloneSelectedRepositoryButton(
    selectedItem: IAPIRepository | null
  ) {
    if (selectedItem === null) {
      return null
    }

    return (
      <Button
        type="primary"
        className="clone-selected-repository"
        onClick={this.onCloneSelectedRepository}
      >
        克隆{' '}
        <strong>
          {selectedItem.owner.login}/{selectedItem.name}
        </strong>
      </Button>
    )
  }

  private onCloneSelectedRepository = () => {
    const selectedItem = this.state.selectedRepository

    if (selectedItem !== null) {
      this.props.onClone(selectedItem.clone_url)
    }
  }

  private onSelectionChanged = (selectedRepository: IAPIRepository | null) => {
    this.setState({ selectedRepository })
  }

  private onFilterTextChanged = (filterText: string) => {
    this.setState({ filterText })
  }

  // Note: this wrapper is necessary in order to ensure
  // `onClone` does not get passed a click event
  // and accidentally interpret that as a url
  // See https://github.com/desktop/desktop/issues/8394
  private onShowClone = () => this.props.onClone()

  private renderButtonGroupButton(
    symbol: OcticonSymbol,
    title: string,
    onClick: () => void,
    type?: 'submit',
    autoFocus?: boolean
  ) {
    return (
      <Button
        onClick={onClick}
        htmlType={type ?? 'button'}
        autoFocus={autoFocus}
        block={true}
        style={{
          justifyContent: 'flex-start',
          textAlign: 'left',
          height: 'auto',
          padding: token.padding,
          gap: token.marginSM,
          borderRadius: token.borderRadiusLG,
          borderColor: token.colorBorderSecondary,
          whiteSpace: 'normal',
        }}
      >
        <Flex
          className="repository-setup-action-icon"
          align="center"
          justify="center"
          style={{
            flex: 'none',
            height: token.controlHeightLG,
            aspectRatio: '1',
            borderRadius: token.borderRadius,
            background: token.colorPrimaryBg,
            color: token.colorPrimary,
          }}
        >
          <Octicon symbol={symbol} height={token.sizeMD} />
        </Flex>
        <strong style={{ flex: 1, fontSize: token.fontSizeLG }}>{title}</strong>
        <Octicon symbol={octicons.chevronRight} />
      </Button>
    )
  }

  private renderTutorialRepositoryButton() {
    // No tutorial if you're not signed in.
    if (!this.isUserSignedIn()) {
      return null
    }

    if (this.props.tutorialPaused) {
      return this.renderButtonGroupButton(
        octicons.mortarBoard,
        '继续入门教程',
        this.props.onResumeTutorialRepository,
        'submit'
      )
    } else {
      return this.renderButtonGroupButton(
        octicons.mortarBoard,
        '创建教程仓库…',
        this.props.onCreateTutorialRepository,
        'submit'
      )
    }
  }

  private renderCloneButton() {
    return this.renderButtonGroupButton(
      octicons.repoClone,
      '克隆远程仓库',
      this.onShowClone,
      undefined,
      !this.isUserSignedIn()
    )
  }

  private renderCreateRepositoryButton() {
    return this.renderButtonGroupButton(
      octicons.plus,
      '创建新仓库',
      this.props.onCreate
    )
  }

  private renderAddExistingRepositoryButton() {
    return this.renderButtonGroupButton(
      octicons.fileDirectory,
      '添加本地仓库',
      this.props.onAdd
    )
  }

  private renderGetStartedActions() {
    return (
      <div className="content-pane repository-setup-panel">
        <Flex
          className="repository-setup-actions"
          vertical={true}
          gap={token.marginSM}
        >
          {this.renderTutorialRepositoryButton()}
          {this.renderCloneButton()}
          {this.renderCreateRepositoryButton()}
          {this.renderAddExistingRepositoryButton()}
        </Flex>

        <div
          className="drag-drop-info repository-drop-hint"
          style={{
            justifyContent: 'center',
            border: `1px dashed ${token.colorBorder}`,
            borderRadius: token.borderRadiusLG,
            color: token.colorTextSecondary,
            background: token.colorBgLayout,
          }}
        >
          <Octicon symbol={octicons.upload} />
          将仓库文件夹拖到此处即可添加
        </div>
      </div>
    )
  }
}

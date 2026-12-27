import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { Spinner } from '../lib/antd-ui/spinner'

import { SearchField } from '../lib/antd-ui/search-field'
import { showEditMenu } from '../lib/edit-menu'
import { x as clearIcon } from '../octicons/octicons.generated'
import { Checkbox } from '../lib/antd-ui/checkbox'
import { Label } from '../lib/antd-ui/label'
import { controlAttributes } from '../lib/aria-types'
import { Alert } from '../lib/antd-ui/alert'
import { Modal } from '../lib/antd-ui/modal'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button as HeroButton } from '../lib/antd-ui/button'
import * as React from 'react'
import memoizeOne from 'memoize-one'
import {
  getAccountRepositoryChanges,
  getInitialAccountRepositorySelection,
  getRepositoriesForAccountHost,
} from '../../lib/account-repositories'
import { Account, isSameAccount } from '../../models/account'
import {
  Repository,
  RepositoryWithGitHubRepository,
  getRepositoryAccountIdentity,
} from '../../models/repository'

import { Dispatcher } from '../dispatcher'

import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'

interface IManageAccountRepositoriesDialogProps {
  readonly account: Account
  readonly accounts: ReadonlyArray<Account>
  readonly repositories: ReadonlyArray<Repository>
  readonly dispatcher: Dispatcher
  readonly onDismissed: () => void
}

interface IManageAccountRepositoriesDialogState {
  readonly selected: ReadonlySet<number>
  /**
   * The repositories the selection has been initialized for, so that
   * repositories added while the dialog is open get the default selection
   * without resetting the user's choices for existing ones.
   */
  readonly knownRepositoryIds: ReadonlySet<number>
  /** The repositories that knownRepositoryIds was computed from. */
  readonly knownRepositories: ReadonlyArray<Repository> | null
  readonly filterText: string
  readonly isSubmitting: boolean
  readonly error: string | null
}

/**
 * Describe a repository's current account assignment relative to the account
 * being managed.
 */
export function describeRepositoryAccount(
  repository: Repository,
  account: Account,
  accounts: ReadonlyArray<Account>
): string {
  const identity = getRepositoryAccountIdentity(repository)
  if (identity === null) {
    return '未关联账户'
  }
  if (isSameAccount(account, identity)) {
    return `@${identity.login}（当前账户）`
  }
  return accounts.some(a => isSameAccount(a, identity))
    ? `@${identity.login}`
    : `@${identity.login}（已退出登录）`
}

function matchesFilter(
  repository: RepositoryWithGitHubRepository,
  filter: string
) {
  return [
    repository.name,
    repository.gitHubRepository.fullName,
    repository.alias ?? '',
    repository.path,
  ].some(value => value.toLowerCase().includes(filter))
}

/** How a repository is currently assigned relative to the managed account. */
type RepositoryAssignment = 'unassigned' | 'this-account' | 'other-account'

function getRepositoryAssignment(
  repository: Repository,
  account: Account
): RepositoryAssignment {
  const identity = getRepositoryAccountIdentity(repository)
  if (identity === null) {
    return 'unassigned'
  }
  return isSameAccount(account, identity) ? 'this-account' : 'other-account'
}

interface IAccountRepositoryRowProps {
  readonly repository: RepositoryWithGitHubRepository
  readonly association: string
  readonly assignment: RepositoryAssignment
  readonly selected: boolean
  readonly onChange: (
    repository: RepositoryWithGitHubRepository,
    selected: boolean
  ) => void
}

class AccountRepositoryRow extends React.Component<IAccountRepositoryRowProps> {
  private onChange = (checked: boolean) => {
    this.props.onChange(this.props.repository, checked)
  }

  public render() {
    const { repository, association, assignment, selected } = this.props
    const descriptionId = `manage-account-repository-${repository.id}`
    return (
      <li className="account-repository">
        <Checkbox
          className="checkbox-component"
          isSelected={selected}
          onChange={this.onChange}
          onDoubleClick={event => event.stopPropagation()}
          {...controlAttributes({ describedby: descriptionId })}
        >
          <Checkbox.Content>
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Label>{repository.alias ?? repository.name}</Label>
          </Checkbox.Content>
        </Checkbox>
        <div id={descriptionId} className="account-repository-details">
          <span className="account-repository-full-name">
            {repository.gitHubRepository.fullName}
          </span>
          <span className={`account-repository-association ${assignment}`}>
            {assignment !== 'unassigned' && (
              <Octicon symbol={octicons.person} />
            )}
            {association}
          </span>
        </div>
      </li>
    )
  }
}

/** Assigns the account to the selected repositories on its host. */
export class ManageAccountRepositoriesDialog extends React.Component<
  IManageAccountRepositoriesDialogProps,
  IManageAccountRepositoriesDialogState
> {
  public static getDerivedStateFromProps(
    props: IManageAccountRepositoriesDialogProps,
    state: IManageAccountRepositoriesDialogState
  ): Partial<IManageAccountRepositoriesDialogState> | null {
    if (props.repositories === state.knownRepositories) {
      return null
    }

    const hostRepositories = getRepositoriesForAccountHost(
      props.repositories,
      props.account
    )
    const added = hostRepositories.filter(
      r => !state.knownRepositoryIds.has(r.id)
    )
    const ids = new Set(hostRepositories.map(r => r.id))
    const selected = new Set([...state.selected].filter(id => ids.has(id)))
    for (const id of getInitialAccountRepositorySelection(
      added,
      props.account
    )) {
      selected.add(id)
    }

    return {
      selected,
      knownRepositoryIds: ids,
      knownRepositories: props.repositories,
    }
  }

  private getHostRepositories = memoizeOne(
    (repositories: ReadonlyArray<Repository>, account: Account) =>
      getRepositoriesForAccountHost(repositories, account)
  )

  private getFilteredRepositories = memoizeOne(
    (
      repositories: ReadonlyArray<RepositoryWithGitHubRepository>,
      filterText: string
    ) => {
      const filter = filterText.trim().toLowerCase()
      return filter.length === 0
        ? repositories
        : repositories.filter(r => matchesFilter(r, filter))
    }
  )

  public constructor(props: IManageAccountRepositoriesDialogProps) {
    super(props)
    this.state = {
      selected: new Set(),
      knownRepositoryIds: new Set(),
      knownRepositories: null,
      filterText: '',
      isSubmitting: false,
      error: null,
    }
  }

  private get hostRepositories() {
    return this.getHostRepositories(this.props.repositories, this.props.account)
  }

  private get filteredRepositories() {
    return this.getFilteredRepositories(
      this.hostRepositories,
      this.state.filterText
    )
  }

  private get hasChanges() {
    return (
      getAccountRepositoryChanges(
        this.hostRepositories,
        this.props.account,
        this.state.selected
      ).length > 0
    )
  }

  private onFilterTextChanged = (filterText: string) => {
    this.setState({ filterText })
  }

  private setSelected(ids: ReadonlyArray<number>, selected: boolean) {
    this.setState(state => {
      const next = new Set(state.selected)
      for (const id of ids) {
        if (selected) {
          next.add(id)
        } else {
          next.delete(id)
        }
      }
      return { selected: next }
    })
  }

  private onSelectAll = () => {
    this.setSelected(
      this.filteredRepositories.map(r => r.id),
      true
    )
  }

  private onSelectNone = () => {
    this.setSelected(
      this.filteredRepositories.map(r => r.id),
      false
    )
  }

  private onSubmit = async () => {
    const { account, dispatcher } = this.props
    const shown = new Set(this.hostRepositories.map(r => r.id))
    this.setState({ isSubmitting: true, error: null })
    try {
      await dispatcher.updateAccountRepositories(
        account,
        shown,
        this.state.selected
      )
    } catch (e) {
      this.setState({
        isSubmitting: false,
        error: e instanceof Error ? e.message : String(e),
      })
      return
    }
    this.props.onDismissed()
  }

  private onRepositoryChanged = (
    repository: RepositoryWithGitHubRepository,
    selected: boolean
  ) => {
    this.setSelected([repository.id], selected)
  }

  private renderRepository = (repository: RepositoryWithGitHubRepository) => (
    <AccountRepositoryRow
      key={repository.id}
      repository={repository}
      association={describeRepositoryAccount(
        repository,
        this.props.account,
        this.props.accounts
      )}
      assignment={getRepositoryAssignment(repository, this.props.account)}
      selected={this.state.selected.has(repository.id)}
      onChange={this.onRepositoryChanged}
    />
  )

  private renderEmpty() {
    return (
      <p>
        {this.props.account.friendlyEndpoint} 上没有可与 @
        {this.props.account.login} 关联的仓库。
      </p>
    )
  }

  private renderRepositories() {
    const { account } = this.props
    const repositories = this.filteredRepositories
    const total = this.hostRepositories.length
    const selectedCount = this.hostRepositories.filter(r =>
      this.state.selected.has(r.id)
    ).length
    return (
      <>
        <p>
          请选择 {account.friendlyEndpoint} 上的仓库。所选仓库将使用 @
          {account.login} 发送 GitHub API 请求并进行 HTTPS 身份验证。这不会更改
          Git 远程仓库配置。如果你在 Git
          设置中为每个账户单独配置了提交者姓名和邮箱，所选仓库也会使用此账户的姓名和邮箱提交更改。
        </p>
        <SearchField
          className="text-box-component account-repositories-filter display-clear-button display-prefixed-icon"
          onChange={this.onFilterTextChanged}
          value={this.state.filterText}
          {...controlAttributes({ label: '筛选仓库' })}
        >
          <SearchField.Group>
            <SearchField.SearchIcon className="prefixed-icon" />
            <SearchField.Input
              placeholder="筛选仓库"
              spellCheck={false}
              onContextMenu={showEditMenu}
            />
            <SearchField.ClearButton
              className="clear-button"
              {...controlAttributes({ label: '清空' })}
            />
          </SearchField.Group>
        </SearchField>
        <div className="account-repositories-box">
          <div className="account-repositories-header">
            <span className="account-repositories-count">
              已选择 {selectedCount} 个，共 {total} 个
            </span>
            <HeroButton
              variant="secondary"
              className="button-component small-button"
              size="sm"
              onClick={this.onSelectAll}
            >
              全选
            </HeroButton>
            <HeroButton
              variant="secondary"
              className="button-component small-button"
              size="sm"
              onClick={this.onSelectNone}
            >
              全不选
            </HeroButton>
          </div>
          {repositories.length === 0 ? (
            <p className="account-repositories-no-matches">
              没有符合筛选条件的仓库。
            </p>
          ) : (
            <ul
              className="account-repositories-list"
              aria-label={`${account.friendlyEndpoint} 上的仓库`}
            >
              {repositories.map(this.renderRepository)}
            </ul>
          )}
        </div>
        <p className="account-repositories-note">
          取消勾选已关联 @{account.login}{' '}
          的仓库会解除关联。其他未勾选的仓库会保留原有的账户关联。
        </p>
      </>
    )
  }

  public render() {
    const isEmpty = this.hostRepositories.length === 0
    const { isSubmitting, error } = this.state
    return (
      <ModalHost
        id="manage-account-repositories"
        onDismissed={this.props.onDismissed}
        onSubmit={isEmpty ? this.props.onDismissed : this.onSubmit}
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading
                level={1}
                id={headingId}
              >{`管理 @${this.props.account.login} 的仓库`}</Modal.Heading>
              {isSubmitting && <Spinner className="icon" size="sm" />}
              <HeroButton
                variant="ghost"
                size="sm"
                className="close"
                onPress={dismiss}
              >
                <span className="sr-only">关闭</span>
                <Octicon symbol={clearIcon} />
              </HeroButton>
            </Modal.Header>
            <Form onSubmit={submit} onReset={dismiss}>
              <Fieldset
                render={props => (
                  <fieldset {...props} disabled={isSubmitting} />
                )}
              >
                {error !== null && (
                  <Alert
                    status="danger"
                    className="dialog-banner dialog-error"
                    role="alert"
                  >
                    <Octicon symbol={octicons.stop} />
                    <Alert.Content>{error}</Alert.Content>
                  </Alert>
                )}
                <Modal.Body className="dialog-content">
                  {isEmpty ? this.renderEmpty() : this.renderRepositories()}
                </Modal.Body>
                {isEmpty ? (
                  <Modal.Footer className="dialog-footer">
                    <ButtonGroup className="button-group">
                      <HeroButton
                        variant="primary"
                        className="button-component"
                        type="submit"
                      >
                        关闭
                      </HeroButton>
                    </ButtonGroup>
                  </Modal.Footer>
                ) : (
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
                        isDisabled={!this.hasChanges}
                      >
                        关联所选仓库
                      </HeroButton>
                    </ButtonGroup>
                  </Modal.Footer>
                )}
              </Fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }
}

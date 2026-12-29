import { ModalHost } from '../window/modal-host'
import {
  Alert,
  Button,
  Checkbox,
  Flex,
  Form,
  Input,
  Spin,
  Typography,
} from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import { List } from '../lib/list'
import { showEditMenu } from '../lib/edit-menu'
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
  readonly activeRepositoryId: number | null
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

const repositoryRowHeight = token.controlHeightSM * 2

/** Assigns the account to the selected repositories on its host. */
export class ManageAccountRepositoriesDialog extends React.Component<
  IManageAccountRepositoriesDialogProps,
  IManageAccountRepositoriesDialogState
> {
  private readonly list = React.createRef<List>()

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
      activeRepositoryId: null,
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

  private onFilterTextChanged = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    this.setState({ filterText: event.target.value, activeRepositoryId: null })
    this.list.current?.scrollToTop()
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

  private renderRepository = (index: number) => {
    const repository = this.filteredRepositories[index]
    const { account, accounts } = this.props
    const assignment = getRepositoryAssignment(repository, account)
    const association = describeRepositoryAccount(repository, account, accounts)
    const name = repository.alias ?? repository.name
    const fullName = repository.gitHubRepository.fullName
    return (
      <Checkbox
        key={repository.id}
        className="account-repository-row"
        checked={this.state.selected.has(repository.id)}
        tabIndex={-1}
        onChange={event =>
          this.setSelected([repository.id], event.target.checked)
        }
        styles={{
          root: {
            width: '100%',
            height: '100%',
            alignItems: 'center',
            paddingInline: token.paddingXS,
            background:
              this.state.activeRepositoryId === repository.id
                ? token.colorPrimaryBg
                : undefined,
          },
          label: { flex: 1, minWidth: 0 },
        }}
      >
        <Flex
          component="span"
          className="account-repository-summary"
          align="center"
          gap={token.marginXS}
        >
          <Flex
            component="span"
            className="account-repository-details"
            vertical={true}
            style={{ flex: 1, minWidth: 0 }}
          >
            <Typography.Text ellipsis={{ tooltip: name }}>
              {name}
            </Typography.Text>
            <Typography.Text type="secondary" ellipsis={{ tooltip: fullName }}>
              {fullName}
            </Typography.Text>
          </Flex>
          <Flex
            component="span"
            className={`account-repository-association ${assignment}`}
            align="center"
            gap={token.marginXXS}
            style={{ maxWidth: '45%', minWidth: 0 }}
          >
            {assignment !== 'unassigned' && (
              <Octicon symbol={octicons.person} />
            )}
            <Typography.Text
              type="secondary"
              ellipsis={{ tooltip: association }}
            >
              {association}
            </Typography.Text>
          </Flex>
        </Flex>
      </Checkbox>
    )
  }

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
    const selectedCount = this.state.selected.size
    const activeRow = repositories.findIndex(
      r => r.id === this.state.activeRepositoryId
    )
    return (
      <>
        <p>
          请选择 {account.friendlyEndpoint} 上的仓库。所选仓库将使用 @
          {account.login} 发送 GitHub API 请求并进行 HTTPS 身份验证。这不会更改
          Git 远程仓库配置。如果你在 Git
          设置中为每个账户单独配置了提交者姓名和邮箱，所选仓库也会使用此账户的姓名和邮箱提交更改。
        </p>
        <Input
          className="account-repositories-filter"
          onChange={this.onFilterTextChanged}
          value={this.state.filterText}
          prefix={<Octicon symbol={octicons.search} />}
          placeholder="筛选仓库"
          onContextMenu={showEditMenu}
          spellCheck={false}
          allowClear={true}
          onKeyDown={event => {
            if (event.key === 'ArrowDown' && repositories.length > 0) {
              event.preventDefault()
              this.list.current?.focus()
            }
          }}
        />
        <div className="account-repositories-box" style={{ flex: 'none' }}>
          <Flex
            className="account-repositories-header"
            align="center"
            gap={token.marginXS}
            style={{
              height: token.controlHeight,
              paddingInline: token.paddingXS,
            }}
          >
            <span className="account-repositories-count" style={{ flex: 1 }}>
              已选择 {selectedCount} 个，共 {total} 个
            </span>
            <Button size="small" onClick={this.onSelectAll}>
              全选
            </Button>
            <Button size="small" onClick={this.onSelectNone}>
              全不选
            </Button>
          </Flex>
          <Flex
            className="account-repositories-list"
            align="center"
            justify="center"
            style={{
              height: repositoryRowHeight * 5,
              maxHeight: '35vh',
              overflow: 'hidden',
            }}
          >
            {repositories.length === 0 ? (
              <Typography.Text type="secondary">
                没有符合筛选条件的仓库。
              </Typography.Text>
            ) : (
              <List
                ref={this.list}
                rowCount={repositories.length}
                rowHeight={repositoryRowHeight}
                rowRenderer={this.renderRepository}
                selectedRows={activeRow < 0 ? [] : [activeRow]}
                onSelectedRowChanged={index =>
                  this.setState({ activeRepositoryId: repositories[index].id })
                }
                onRowClick={(index, source) => {
                  // Mouse clicks are handled by the native checkbox label.
                  if (source.kind === 'keyboard' && !this.state.isSubmitting) {
                    const id = repositories[index].id
                    this.setSelected([id], !this.state.selected.has(id))
                  }
                }}
              />
            )}
          </Flex>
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
            <Flex
              className="dialog-header"
              align="center"
              gap={token.marginXS}
              style={{
                padding: `${token.paddingSM}px ${token.paddingLG}px`,
                height: 'auto',
              }}
            >
              <Typography.Title
                level={5}
                id={headingId}
                style={{
                  margin: 0,
                  flex: 1,
                  minWidth: 0,
                }}
              >{`管理 @${this.props.account.login} 的仓库`}</Typography.Title>
              {isSubmitting && <Spin size="small" />}
              <Button
                type="text"
                size="small"
                className="close"
                onClick={dismiss}
                title="关闭"
              >
                <Octicon symbol={octicons.x} />
              </Button>
            </Flex>
            <Form
              layout="vertical"
              onFinish={() => submit()}
              onReset={dismiss}
              disabled={isSubmitting}
            >
              {error !== null && (
                <Alert
                  type="error"
                  className="dialog-banner dialog-error"
                  showIcon={true}
                  description={error}
                />
              )}
              <Flex
                className="dialog-content"
                vertical={true}
                style={{
                  padding: token.paddingLG,
                  paddingTop: token.paddingXS,
                  minWidth: 0,
                  overflow: 'auto',
                }}
              >
                {isEmpty ? this.renderEmpty() : this.renderRepositories()}
              </Flex>
              <Flex
                className="dialog-footer"
                justify="end"
                gap={token.marginXS}
                wrap={true}
                style={{
                  padding: `${token.paddingSM}px ${token.paddingLG}px`,
                  background: token.colorBgLayout,
                  borderTop: `${token.lineWidth}px solid ${token.colorBorderSecondary}`,
                }}
              >
                {isEmpty ? (
                  <Button type="primary" htmlType="submit">
                    关闭
                  </Button>
                ) : (
                  <>
                    <Button htmlType="reset">取消</Button>
                    <Button
                      type="primary"
                      htmlType="submit"
                      disabled={!this.hasChanges || isSubmitting}
                    >
                      关联所选仓库
                    </Button>
                  </>
                )}
              </Flex>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }
}

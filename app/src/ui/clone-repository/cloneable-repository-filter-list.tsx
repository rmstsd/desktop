import { Chip } from '../lib/antd-ui/chip'
import { whenClipped } from '../lib/when-clipped'
import { Button } from '../lib/antd-ui/button'
import { controlAttributes } from '../lib/aria-types'
import { Tooltip } from '../lib/antd-ui/tooltip'
import { Surface } from '../lib/antd-ui/surface'
import * as React from 'react'
import { Account } from '../../models/account'
import { IFilterListGroup } from '../lib/filter-list'
import { IAPIRepository } from '../../lib/api'
import {
  ICloneableRepositoryListItem,
  groupRepositories,
  YourRepositoriesIdentifier,
} from './group-repositories'
import memoizeOne from 'memoize-one'

import { IMatches } from '../../lib/fuzzy-find'
import { Octicon, syncClockwise } from '../octicons'
import { HighlightText } from '../lib/highlight-text'
import { ClickSource } from '../lib/list'


import { SectionFilterList } from '../lib/section-filter-list'

interface ICloneableRepositoryFilterListProps {
  /** The account to clone from. */
  readonly account: Account

  /**
   * The currently selected repository, or null if no repository
   * is selected.
   */
  readonly selectedItem: IAPIRepository | null

  /** Called when a repository is selected. */
  readonly onSelectionChanged: (selectedItem: IAPIRepository | null) => void

  /**
   * The list of repositories that the account has explicit permissions
   * to access, or null if no repositories has been loaded yet.
   */
  readonly repositories: ReadonlyArray<IAPIRepository> | null

  /**
   * Whether or not the list of repositories is currently being loaded
   * by the API Repositories Store. This determines whether the loading
   * indicator is shown or not.
   */
  readonly loading: boolean

  /**
   * The contents of the filter text box used to filter the list of
   * repositories.
   */
  readonly filterText: string

  /**
   * Called when the filter text is changed by the user entering a new
   * value in the filter text box.
   */
  readonly onFilterTextChanged: (filterText: string) => void

  /**
   * Called when the user requests a refresh of the repositories
   * available for cloning.
   */
  readonly onRefreshRepositories: (account: Account) => void

  /**
   * This function will be called when a pointer device is pressed and then
   * released on a selectable row. Note that this follows the conventions
   * of button elements such that pressing Enter or Space on a keyboard
   * while focused on a particular row will also trigger this event. Consumers
   * can differentiate between the two using the source parameter.
   *
   * Consumers of this event do _not_ have to call event.preventDefault,
   * when this event is subscribed to the list will automatically call it.
   */
  readonly onItemClicked?: (
    repository: IAPIRepository,
    source: ClickSource
  ) => void

  readonly renderPreFilter?: () => React.JSX.Element | null
}

const RowHeight = 31

/**
 * Iterate over all groups until a list item is found that matches
 * the clone url of the provided repository.
 */
function findMatchingListItem(
  groups: ReadonlyArray<IFilterListGroup<ICloneableRepositoryListItem>>,
  selectedRepository: IAPIRepository | null
) {
  if (selectedRepository !== null) {
    for (const group of groups) {
      for (const item of group.items) {
        if (item.url === selectedRepository.clone_url) {
          return item
        }
      }
    }
  }

  return null
}

/**
 * Attempt to locate the source IAPIRepository instance given
 * an ICloneableRepositoryList item using clone_url for the
 * equality comparison.
 */
function findRepositoryForListItem(
  repositories: ReadonlyArray<IAPIRepository>,
  listItem: ICloneableRepositoryListItem
) {
  return repositories.find(r => r.clone_url === listItem.url) || null
}

export class CloneableRepositoryFilterList extends React.PureComponent<ICloneableRepositoryFilterListProps> {
  /**
   * A memoized function for grouping repositories for display
   * in the FilterList. The group will not be recomputed as long
   * as the provided list of repositories is equal to the last
   * time the method was called (reference equality).
   */
  private getRepositoryGroups = memoizeOne(
    (repositories: ReadonlyArray<IAPIRepository> | null, login: string) =>
      repositories === null ? [] : groupRepositories(repositories, login)
  )

  /**
   * A memoized function for finding the selected list item based
   * on an IAPIRepository instance. The selected item will not be
   * recomputed as long as the provided list of repositories and
   * the selected data object is equal to the last time the method
   * was called (reference equality).
   *
   * See findMatchingListItem for more details.
   */
  private getSelectedListItem = memoizeOne(findMatchingListItem)

  public componentDidMount() {
    if (this.props.repositories === null) {
      this.refreshRepositories()
    }
  }

  public componentDidUpdate(prevProps: ICloneableRepositoryFilterListProps) {
    if (
      prevProps.repositories !== this.props.repositories &&
      this.props.repositories === null
    ) {
      this.refreshRepositories()
    }
  }

  private refreshRepositories = () => {
    this.props.onRefreshRepositories(this.props.account)
  }

  private getGroupAriaLabelGetter =
    (groups: ReadonlyArray<IFilterListGroup<ICloneableRepositoryListItem>>) =>
    (group: number) => {
      const groupIdentifier = groups[group].identifier
      return groupIdentifier === YourRepositoriesIdentifier
        ? this.getYourRepositoriesLabel()
        : groupIdentifier
    }

  public render() {
    const { repositories, account, selectedItem } = this.props

    const groups = this.getRepositoryGroups(repositories, account.login)
    const selectedListItem = this.getSelectedListItem(groups, selectedItem)

    return (
      <SectionFilterList<ICloneableRepositoryListItem>
        className="clone-github-repo"
        rowHeight={RowHeight}
        selectedItem={selectedListItem}
        renderItem={this.renderItem}
        renderGroupHeader={this.renderGroupHeader}
        onSelectionChanged={this.onSelectionChanged}
        invalidationProps={groups}
        groups={groups}
        filterText={this.props.filterText}
        onFilterTextChanged={this.props.onFilterTextChanged}
        renderNoItems={this.renderNoItems}
        renderPostFilter={this.renderPostFilter}
        renderPreFilter={this.props.renderPreFilter}
        onItemClick={this.props.onItemClicked ? this.onItemClick : undefined}
        placeholderText="筛选仓库"
        getGroupAriaLabel={this.getGroupAriaLabelGetter(groups)}
      />
    )
  }

  private onItemClick = (
    item: ICloneableRepositoryListItem,
    source: ClickSource
  ) => {
    const { onItemClicked, repositories } = this.props

    if (onItemClicked === undefined || repositories === null) {
      return
    }

    const selectedItem = findRepositoryForListItem(repositories, item)

    if (selectedItem !== null) {
      onItemClicked(selectedItem, source)
    }
  }

  private onSelectionChanged = (item: ICloneableRepositoryListItem | null) => {
    if (item === null || this.props.repositories === null) {
      this.props.onSelectionChanged(null)
    } else {
      this.props.onSelectionChanged(
        findRepositoryForListItem(this.props.repositories, item)
      )
    }
  }

  private getYourRepositoriesLabel = () => {
    return '你的仓库'
  }

  private renderGroupHeader = (identifier: string) => {
    let header = identifier
    if (identifier === YourRepositoriesIdentifier) {
      header = this.getYourRepositoriesLabel()
    }
    return (
      <div className="clone-repository-list-content clone-repository-list-group-header">
        {header}
      </div>
    )
  }

  private renderItem = (
    item: ICloneableRepositoryListItem,
    matches: IMatches
  ) => {
    return (
      <div className="clone-repository-list-item">
        <Octicon className="icon" symbol={item.icon} />
        <Tooltip delay={400} isDisabled={!item.text[0]}>
          <Tooltip.Trigger
            role="presentation"
            tabIndex={-1}
            render={props => (
              <div
                {...props}
                className="name clone-repository-item-name"
                onMouseEnter={whenClipped(props.onMouseEnter)}
                onPointerEnter={whenClipped(props.onPointerEnter)}
                onFocus={whenClipped(props.onFocus)}
              />
            )}
          >
            <HighlightText text={item.text[0]} highlight={matches.title} />
          </Tooltip.Trigger>
          <Tooltip.Content>
            <div className="tooltip-content clone-repository-name-tooltip">{item.text[0]}</div>
          </Tooltip.Content>
        </Tooltip>
        {item.archived && <div className="archived clone-repository-archive-status">已归档</div>}
      </div>
    )
  }

  private renderPostFilter = () => {
    const tooltip = '刷新仓库列表'

    return (
      <Tooltip delay={400} isDisabled={!tooltip}>
        <Button
          variant="secondary"
          className="button-component"
          isDisabled={this.props.loading}
          onClick={this.refreshRepositories}
          {...controlAttributes({ label: tooltip })}
        >
          <Octicon
            symbol={syncClockwise}
            className={this.props.loading ? 'spin' : undefined}
          />
        </Button>
        <Tooltip.Content>{tooltip}</Tooltip.Content>
      </Tooltip>
    )
  }

  private renderNoItems = () => {
    const { loading, repositories, account } = this.props

    if (loading && (repositories === null || repositories.length === 0)) {
      return (
        <Surface className="no-items loading clone-repositories-loading">{`正在从 ${account.friendlyEndpoint} 加载仓库…`}</Surface>
      )
    }

    if (this.props.filterText.length !== 0) {
      return (
        <Surface className="no-items no-results-found clone-repositories-no-results">
          <div className="clone-repositories-no-results-message">
            找不到与以下内容匹配的仓库： <Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>{this.props.filterText}</Chip>
          </div>
        </Surface>
      )
    }

    return (
      <Surface className="no-items empty-repository-list clone-account-empty-state">
        <div className="clone-account-empty-message">
          <Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>{this.props.account.login}</Chip> 在 {account.friendlyEndpoint}{' '}
          上似乎没有仓库。{' '}
          <Button
            variant="ghost"
            className="link-button-component"
            onClick={this.refreshRepositories}
          >
            刷新列表
          </Button>{' '}
          如果你最近创建了仓库，请刷新列表。
        </div>
      </Surface>
    )
  }
}

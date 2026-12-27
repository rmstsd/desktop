import { Popover } from '../lib/antd-ui/popover'
import { controlAttributes } from '../lib/aria-types'
import { Tooltip } from '../lib/antd-ui/tooltip'
import { Checkbox } from '../lib/antd-ui/checkbox'
import { Label } from '../lib/antd-ui/label'
import { Button as HeroButton } from '../lib/antd-ui/button'
import * as React from 'react'

import {
  countActiveFilterOptions,
  hasActiveFilters,
} from './filter-changes-logic'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'
import { IFileListFilterState } from '../../lib/app-state'

import memoizeOne from 'memoize-one'

import classNames from 'classnames'
import { IChangesListItem } from './filter-changes-list'
import { WorkingDirectoryStatus } from '../../models/status'

interface IChangesListFilterOptionsProps {
  readonly fileListFilter: IFileListFilterState
  readonly filteredItems: Map<string, IChangesListItem>
  readonly workingDirectory: WorkingDirectoryStatus
  readonly onFilterToIncludedInCommit: () => void
  readonly onFilterExcludedFiles: () => void
  readonly onFilterDeletedFiles: () => void
  readonly onFilterModifiedFiles: () => void
  readonly onFilterNewFiles: () => void
  readonly onClearAllFilters: () => void
}

interface IChangesListFilterOptionsState {
  readonly isFilterOptionsOpen: boolean
}

/**
 * Component to render filter options for the changes list.
 *
 * Allows users to filter files based on their status (new, modified, deleted, etc.)
 * and includes a button to clear all filters.
 */
export class ChangesListFilterOptions extends React.Component<
  IChangesListFilterOptionsProps,
  IChangesListFilterOptionsState
> {
  private getFilterCounts = memoizeOne(
    (
      wd: WorkingDirectoryStatus,
      filteredItems: Map<string, IChangesListItem>
    ) => {
      const counts = {
        newFilesCount: 0,
        modifiedFilesCount: 0,
        deletedFilesCount: 0,
        includedFilesCount: 0,
        excludedFilesCount: 0,
      }

      Array.from(filteredItems.values()).forEach(v => {
        const file = wd.findFileWithID(v.id)
        if (file) {
          if (file.isNew() || file.isUntracked()) {
            counts.newFilesCount++
          }
          if (file.isModified()) {
            counts.modifiedFilesCount++
          }
          if (file.isDeleted()) {
            counts.deletedFilesCount++
          }
          if (file.isIncludedInCommit()) {
            counts.includedFilesCount++
          }
          if (file.isExcludedFromCommit()) {
            counts.excludedFilesCount++
          }
        }
      })

      return counts
    }
  )

  private filterOptionsButtonRef: HTMLButtonElement | null = null

  public constructor(props: IChangesListFilterOptionsProps) {
    super(props)

    this.state = {
      isFilterOptionsOpen: false,
    }
  }

  private closeFilterOptions = () => {
    this.setState({ isFilterOptionsOpen: false })
  }

  private onFilterToIncludedInCommit = () => {
    this.props.onFilterToIncludedInCommit()
    this.closeFilterOptions()
  }

  private onFilterExcludedFiles = () => {
    this.props.onFilterExcludedFiles()
    this.closeFilterOptions()
  }

  private onFilterDeletedFiles = () => {
    this.props.onFilterDeletedFiles()
    this.closeFilterOptions()
  }

  private onFilterModifiedFiles = () => {
    this.props.onFilterModifiedFiles()
    this.closeFilterOptions()
  }

  private onFilterNewFiles = () => {
    this.props.onFilterNewFiles()
    this.closeFilterOptions()
  }

  private onClearAllFilters = () => {
    this.props.onClearAllFilters()
    this.closeFilterOptions()
  }

  // Opens the filter options popover, or closes it if it's already open.
  private toggleFilterOptionsOpen = () => {
    this.setState(prevState => ({
      isFilterOptionsOpen: !prevState.isFilterOptionsOpen,
    }))
  }

  private renderFilterOptions() {
    // Check if any filters are active
    const filtersActive = hasActiveFilters(this.props.fileListFilter)

    const {
      newFilesCount,
      modifiedFilesCount,
      deletedFilesCount,
      excludedFilesCount,
      includedFilesCount,
    } = this.getFilterCounts(
      this.props.workingDirectory,
      this.props.filteredItems
    )

    return (
      <Popover.Content
        isOpen
        triggerRef={{ current: this.filterOptionsButtonRef }}
        placement="bottom end"
        containerPadding={10}
        onOpenChange={open => {
          if (!open) this.closeFilterOptions()
        }}
        className="popover popover-component filter-popover"
      >
        <Popover.Arrow />
        <Popover.Dialog
          className="popover-content"
          {...controlAttributes({ labelledby: 'filter-options-header' })}
        >
          <div className="filter-popover-header">
            <h3 id="filter-options-header">筛选选项</h3>
            <HeroButton
              variant="ghost"
              size="sm"
              className="close"
              onClick={this.closeFilterOptions}
              aria-label="关闭"
            >
              <Octicon symbol={octicons.x} />
            </HeroButton>
          </div>
          <div className="filter-options">
            <Checkbox
              className="checkbox-component"
              isSelected={this.props.fileListFilter.isIncludedInCommit}
              onChange={this.onFilterToIncludedInCommit}
              onDoubleClick={event => event.stopPropagation()}
            >
              <Checkbox.Content>
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                <Label>{`将提交的文件（${includedFilesCount}）`}</Label>
              </Checkbox.Content>
            </Checkbox>
            <Checkbox
              className="checkbox-component"
              isSelected={this.props.fileListFilter.isExcludedFromCommit}
              onChange={this.onFilterExcludedFiles}
              onDoubleClick={event => event.stopPropagation()}
            >
              <Checkbox.Content>
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                <Label>{`排除提交的文件（${excludedFilesCount}）`}</Label>
              </Checkbox.Content>
            </Checkbox>
            <Checkbox
              className="checkbox-component"
              isSelected={this.props.fileListFilter.isNewFile}
              onChange={this.onFilterNewFiles}
              onDoubleClick={event => event.stopPropagation()}
            >
              <Checkbox.Content>
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                <Label>{`新增文件（${newFilesCount}）`}</Label>
              </Checkbox.Content>
            </Checkbox>
            <Checkbox
              className="checkbox-component"
              isSelected={this.props.fileListFilter.isModifiedFile}
              onChange={this.onFilterModifiedFiles}
              onDoubleClick={event => event.stopPropagation()}
            >
              <Checkbox.Content>
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                <Label>{`已修改文件（${modifiedFilesCount}）`}</Label>
              </Checkbox.Content>
            </Checkbox>
            <Checkbox
              className="checkbox-component"
              isSelected={this.props.fileListFilter.isDeletedFile}
              onChange={this.onFilterDeletedFiles}
              onDoubleClick={event => event.stopPropagation()}
            >
              <Checkbox.Content>
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                <Label>{`已删除文件（${deletedFilesCount}）`}</Label>
              </Checkbox.Content>
            </Checkbox>
          </div>
          {filtersActive && (
            <div className="filter-options-footer">
              <HeroButton
                variant="secondary"
                className="button-component"
                onClick={this.onClearAllFilters}
              >
                清除筛选条件
              </HeroButton>
            </div>
          )}
        </Popover.Dialog>
      </Popover.Content>
    )
  }

  private onFilterOptionsButtonRef = (buttonRef: HTMLButtonElement | null) => {
    this.filterOptionsButtonRef = buttonRef
  }

  public render() {
    const activeFiltersCount = countActiveFilterOptions(
      this.props.fileListFilter
    )
    const hasActiveFilters = activeFiltersCount > 0
    const buttonTextLabel = `筛选选项 ${
      hasActiveFilters ? `（已应用 ${activeFiltersCount} 项）` : ''
    }`

    return (
      <>
        <Tooltip delay={400} isDisabled={!buttonTextLabel}>
          <HeroButton
            variant="secondary"
            className={classNames(
              'button-component',
              classNames('filter-button', {
                active: hasActiveFilters,
              })
            )}
            ref={this.onFilterOptionsButtonRef}
            onClick={this.toggleFilterOptionsOpen}
            {...controlAttributes({
              expanded: this.state.isFilterOptionsOpen,
              label: buttonTextLabel,
            })}
          >
            <span>
              <Octicon symbol={octicons.filter} />
            </span>
            {hasActiveFilters ? (
              <span className="active-badge">
                <div className="badge-bg">
                  <div className="badge"></div>
                </div>
              </span>
            ) : null}
            <Octicon symbol={octicons.triangleDown} />
          </HeroButton>
          <Tooltip.Content>{buttonTextLabel}</Tooltip.Content>
        </Tooltip>
        {this.state.isFilterOptionsOpen && this.renderFilterOptions()}
      </>
    )
  }
}

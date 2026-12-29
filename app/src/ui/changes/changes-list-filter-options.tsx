import { Badge, Button, Checkbox, Flex, Popover } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import * as React from 'react'

import {
  countActiveFilterOptions,
  hasActiveFilters,
} from './filter-changes-logic'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'
import { IFileListFilterState } from '../../lib/app-state'

import memoizeOne from 'memoize-one'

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

    const filters = this.props.fileListFilter
    return (
      <Flex
        className="changes-filter-options"
        vertical={true}
        gap={token.marginXS}
      >
        <Checkbox
          checked={filters.isIncludedInCommit}
          onChange={this.onFilterToIncludedInCommit}
        >
          将提交的文件（{includedFilesCount}）
        </Checkbox>
        <Checkbox
          checked={filters.isExcludedFromCommit}
          onChange={this.onFilterExcludedFiles}
        >
          排除提交的文件（{excludedFilesCount}）
        </Checkbox>
        <Checkbox checked={filters.isNewFile} onChange={this.onFilterNewFiles}>
          新增文件（{newFilesCount}）
        </Checkbox>
        <Checkbox
          checked={filters.isModifiedFile}
          onChange={this.onFilterModifiedFiles}
        >
          已修改文件（{modifiedFilesCount}）
        </Checkbox>
        <Checkbox
          checked={filters.isDeletedFile}
          onChange={this.onFilterDeletedFiles}
        >
          已删除文件（{deletedFilesCount}）
        </Checkbox>
        {filtersActive && (
          <Button onClick={this.onClearAllFilters}>清除筛选条件</Button>
        )}
      </Flex>
    )
  }

  public render() {
    const count = countActiveFilterOptions(this.props.fileListFilter)
    return (
      <Popover
        title={
          <Flex
            className="changes-filter-options-header"
            align="center"
            justify="space-between"
          >
            筛选选项
            <Button
              type="text"
              size="small"
              title="关闭"
              icon={<Octicon symbol={octicons.x} />}
              onClick={this.closeFilterOptions}
            />
          </Flex>
        }
        content={() => this.renderFilterOptions()}
        placement="bottomLeft"
        trigger="click"
        open={this.state.isFilterOptionsOpen}
        onOpenChange={open => this.setState({ isFilterOptionsOpen: open })}
      >
        <Button
          title={count ? `筛选选项（已应用 ${count} 项）` : '筛选选项'}
          type={count ? 'primary' : 'default'}
          icon={
            <Badge dot={count > 0}>
              <Octicon symbol={octicons.filter} />
            </Badge>
          }
        />
      </Popover>
    )
  }
}

import * as React from 'react'
import memoizeOne from 'memoize-one'
import { mapStatus } from '../../lib/status'

import { CommittedFileChange } from '../../models/status'
import { desktopToken as token } from '../lib/antd-theme'
import {
  FileTreeDirectory,
  FileTreeRow,
  getFileTreeRows,
  toggleDirectory,
} from '../lib/file-tree'
import { ClickSource, List } from '../lib/list'
import { CommittedFileItem } from './committed-file-item'

// Leave the pane's resize handle clear of Monaco's vertical scrollbar.
const resizeGutter = token.paddingXXS

interface IFileListProps {
  readonly files: ReadonlyArray<CommittedFileChange>
  readonly treeView?: boolean
  readonly selectedFile: CommittedFileChange | null
  readonly onSelectedFileChanged: (file: CommittedFileChange) => void
  readonly onRowDoubleClick: (row: number, source: ClickSource) => void
  readonly availableWidth: number
  readonly onContextMenu?: (
    file: CommittedFileChange,
    event: React.MouseEvent<HTMLDivElement>
  ) => void
}

interface IFileListState {
  readonly focusedRow: number | null
  readonly collapsed: ReadonlySet<string>
}

/**
 * Display a list of changed files as part of a commit or stash
 */
export class FileList extends React.Component<IFileListProps, IFileListState> {
  private readonly getRows = memoizeOne(
    (
      files: ReadonlyArray<CommittedFileChange>,
      treeView: boolean,
      collapsed: ReadonlySet<string>
    ): ReadonlyArray<FileTreeRow<CommittedFileChange>> =>
      treeView
        ? getFileTreeRows(files, file => file.path, collapsed)
        : files.map((item, index) => ({ kind: 'file', item, index, depth: 0 }))
  )

  public constructor(props: IFileListProps) {
    super(props)

    this.state = {
      focusedRow: null,
      collapsed: new Set<string>(),
    }
  }

  private get rows() {
    return this.getRows(
      this.props.files,
      this.props.treeView === true,
      this.state.collapsed
    )
  }

  private onToggleDirectory = (path: string) => {
    this.setState(state => ({
      collapsed: toggleDirectory(state.collapsed, path),
      focusedRow: null,
    }))
  }

  private canSelectRow = (row: number) => this.rows[row]?.kind === 'file'

  private onSelectedRowChanged = (row: number) => {
    const entry = this.rows[row]
    if (entry?.kind === 'file') {
      this.props.onSelectedFileChanged(entry.item)
    }
  }

  private onRowDoubleClick = (row: number, source: ClickSource) => {
    const entry = this.rows[row]
    if (entry?.kind === 'file') {
      this.props.onRowDoubleClick(entry.index, source)
    }
  }

  private renderFile = (row: number) => {
    const entry = this.rows[row]
    if (entry.kind === 'directory') {
      return <FileTreeDirectory row={entry} onToggle={this.onToggleDirectory} />
    }

    return (
      <CommittedFileItem
        file={entry.item}
        treeDepth={this.props.treeView ? entry.depth : undefined}
        availableWidth={this.props.availableWidth - resizeGutter}
        focused={this.state.focusedRow === row}
      />
    )
  }

  private selectedRowsForFile(): ReadonlyArray<number> {
    const { selectedFile } = this.props
    const fileIndex = selectedFile
      ? this.rows.findIndex(
          row => row.kind === 'file' && row.item.path === selectedFile.path
        )
      : -1
    return fileIndex >= 0 ? [fileIndex] : []
  }

  private onRowContextMenu = (
    row: number,
    event: React.MouseEvent<HTMLDivElement>
  ) => {
    const entry = this.rows[row]
    if (entry?.kind === 'file') {
      this.props.onContextMenu?.(entry.item, event)
    }
  }

  private getFileAriaLabel = (row: number) => {
    const entry = this.rows[row]
    if (entry.kind === 'directory') {
      return undefined
    }
    const { path, status } = entry.item
    const fileStatus = mapStatus(status)
    return `${path} ${fileStatus}`
  }

  public render() {
    return (
      <div
        className="file-list committed-files-list"
        style={{ minHeight: 0, paddingInlineEnd: resizeGutter }}
      >
        <List
          rowRenderer={this.renderFile}
          rowCount={this.rows.length}
          rowHeight={29}
          canSelectRow={this.canSelectRow}
          selectedRows={this.selectedRowsForFile()}
          onSelectedRowChanged={this.onSelectedRowChanged}
          onRowDoubleClick={this.onRowDoubleClick}
          onRowContextMenu={this.onRowContextMenu}
          onRowKeyboardFocus={this.onRowFocus}
          onRowBlur={this.onRowBlur}
          getRowAriaLabel={this.getFileAriaLabel}
          invalidationProps={{
            focusedRow: this.state.focusedRow,
            rows: this.rows,
          }}
        />
      </div>
    )
  }

  private onRowFocus = (row: number) => {
    this.setState({ focusedRow: row })
  }

  private onRowBlur = (row: number) => {
    if (this.state.focusedRow === row) {
      this.setState({ focusedRow: null })
    }
  }
}

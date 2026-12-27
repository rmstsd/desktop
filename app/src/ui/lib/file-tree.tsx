import { Button, Segmented, Typography } from 'antd'
import * as React from 'react'
import { basename } from 'path'
import { IFileTreeDirectory } from '../../lib/file-tree'
import { getBoolean, setBoolean } from '../../lib/local-storage'
import { IMatches } from '../../lib/fuzzy-find'
import { AppFileStatus, AppFileStatusKind } from '../../models/status'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'
import { HighlightText } from './highlight-text'

export {
  FileTreeRow,
  getFileTreeRows,
  toggleDirectory,
} from '../../lib/file-tree'

const treeViewKey = 'show-file-tree'

export function getTreeView() {
  return getBoolean(treeViewKey, false)
}

export function setTreeView(enabled: boolean) {
  setBoolean(treeViewKey, enabled)
}

interface IFileTreeToggleProps {
  readonly treeView: boolean
  readonly onToggle: () => void
}

export function FileTreeToggle({ treeView, onToggle }: IFileTreeToggleProps) {
  return (
    <Segmented
      size="small"
      value={treeView ? 'tree' : 'list'}
      onChange={onToggle}
      options={[
        { value: 'list', label: '列表', title: '' },
        { value: 'tree', label: '树形', title: '' },
      ]}
    />
  )
}

// Reserve room for the name and status even in deeply nested directories.
export function fileTreeIndent(
  depth?: number
): React.CSSProperties | undefined {
  return depth === undefined
    ? undefined
    : { paddingLeft: `min(${24 + depth * 14}px, 45%)` }
}

interface IFileTreeDirectoryProps {
  readonly row: IFileTreeDirectory
  readonly onToggle: (path: string) => void
}

export function FileTreeDirectory({ row, onToggle }: IFileTreeDirectoryProps) {
  const { collapsed, path, name, depth, count } = row
  const toggle = React.useCallback(() => onToggle(path), [onToggle, path])
  const onKeyDown = React.useCallback(
    (event: React.KeyboardEvent<HTMLButtonElement>) => {
      // Don't let the parent list apply Space or Enter to the selected file.
      event.stopPropagation()
      if (event.key === (collapsed ? 'ArrowRight' : 'ArrowLeft')) {
        event.preventDefault()
        toggle()
      }
    },
    [collapsed, toggle]
  )

  return (
    <Button
      size="small"
      type="text"
      className="file-tree-directory"
      style={{ paddingLeft: `min(${6 + depth * 14}px, 40%)` }}
      onClick={toggle}
      onKeyDown={onKeyDown}
    >
      <Octicon
        symbol={collapsed ? octicons.chevronRight : octicons.chevronDown}
      />
      <Octicon
        className="folder-icon"
        symbol={
          collapsed
            ? octicons.fileDirectoryFill
            : octicons.fileDirectoryOpenFill
        }
      />
      <Typography.Text
        className="folder-name"
        ellipsis={{ tooltip: { title: path, mouseEnterDelay: 0.4 } }}
        style={{ minWidth: 0, color: 'inherit' }}
      >
        {name}
      </Typography.Text>
      <span className="folder-count">{count}</span>
    </Button>
  )
}

interface IFileTreeLabelProps {
  readonly path: string
  readonly status: AppFileStatus
  readonly matches?: IMatches
}

export function FileTreeLabel({ path, status, matches }: IFileTreeLabelProps) {
  const name = basename(path)
  const start = path.lastIndexOf(name)
  const highlight = matches?.title.filter(i => i >= start).map(i => i - start)
  const oldPath =
    status.kind === AppFileStatusKind.Renamed ||
    status.kind === AppFileStatusKind.Copied
      ? status.oldPath
      : undefined
  const oldName = oldPath && basename(oldPath)
  return (
    <span className="file-tree-label">
      <Octicon className="file-tree-icon" symbol={octicons.file} />
      <Typography.Text
        ellipsis={{
          tooltip: {
            title: oldPath ? `${oldPath} → ${path}` : path,
            mouseEnterDelay: 0.4,
          },
        }}
        style={{ minWidth: 0, color: 'inherit' }}
      >
        {oldName && oldName !== name && (
          <>
            <span className="old-name">{oldName}</span>
            <Octicon symbol={octicons.arrowRight} />
          </>
        )}
        {highlight?.length ? (
          <HighlightText text={name} highlight={highlight} />
        ) : (
          <span>{name}</span>
        )}
      </Typography.Text>
    </span>
  )
}

import { Button, Flex, Segmented, Typography } from 'antd'
import * as React from 'react'
import { basename } from 'path'
import { IFileTreeDirectory } from '../../lib/file-tree'
import { getBoolean, setBoolean } from '../../lib/local-storage'
import { IMatches } from '../../lib/fuzzy-find'
import type { ManualConflictResolution } from '../../models/manual-conflict-resolution'
import { AppFileStatus, AppFileStatusKind } from '../../models/status'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'
import { desktopToken as token } from './antd-theme'
import { FileIcon } from './file-status'
import { HighlightText } from './highlight-text'
import { PathLabel } from './path-label'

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

export function FolderIcon({ expanded }: { readonly expanded: boolean }) {
  return (
    <svg
      className="folder-icon"
      data-expanded={expanded}
      width={token.size}
      height={token.size}
      viewBox="0 0 16 16"
      style={{ display: 'block', flex: 'none' }}
    >
      <path
        fill={token.colorPrimary}
        d="M.5 3.5A1.5 1.5 0 0 1 2 2h3.4c.45 0 .8.15 1.1.45L7.65 3.6H13A1.5 1.5 0 0 1 14.5 5.1V12a2 2 0 0 1-2 2H2a1.5 1.5 0 0 1-1.5-1.5Z"
      />
      {expanded && (
        <rect
          x="2"
          y="5"
          width="11"
          height="6"
          rx=".6"
          fill={token.colorPrimaryBg}
        />
      )}
      <path
        fill={token.colorPrimaryHover}
        d={
          expanded
            ? 'M1 13.6 3.15 7.5A1.5 1.5 0 0 1 4.57 6.5h10.15a1 1 0 0 1 .96 1.3l-1.62 5.1a1.55 1.55 0 0 1-1.48 1.1H2a1.5 1.5 0 0 1-1-.4Z'
            : 'M.5 5.5H14A1.5 1.5 0 0 1 15.5 7v5.5A1.5 1.5 0 0 1 14 14H2a1.5 1.5 0 0 1-1.5-1.5Z'
        }
      />
    </svg>
  )
}

interface IFileTreeDirectoryProps {
  readonly row: IFileTreeDirectory
  readonly onToggle: (path: string) => void
  readonly showFolderIcon?: boolean
  readonly highlight?: ReadonlyArray<number>
  readonly className?: string
  readonly style?: React.CSSProperties
}

export function FileTreeDirectory({
  row,
  onToggle,
  showFolderIcon = true,
  highlight,
  className = 'file-tree-directory',
  style,
}: IFileTreeDirectoryProps) {
  const { collapsed, path, name, depth, count } = row
  const toggle = React.useCallback(() => onToggle(path), [onToggle, path])
  const onKeyDown = React.useCallback(
    (event: React.KeyboardEvent<HTMLButtonElement>) => {
      // Don't let the parent list apply Space or Enter to the selected item.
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
      className={className}
      style={{ paddingLeft: `min(${6 + depth * 14}px, 40%)`, ...style }}
      onClick={toggle}
      onKeyDown={onKeyDown}
    >
      <Octicon
        symbol={collapsed ? octicons.chevronRight : octicons.chevronDown}
      />
      {showFolderIcon && <FolderIcon expanded={!collapsed} />}
      <Typography.Text
        className="folder-name"
        ellipsis={{ tooltip: { title: path, mouseEnterDelay: 0.4 } }}
        style={{ minWidth: 0, color: 'inherit' }}
      >
        {highlight ? <HighlightText text={name} highlight={highlight} /> : name}
      </Typography.Text>
      <span
        className="folder-count"
        style={{ marginInlineStart: 'auto', color: token.colorTextSecondary }}
      >
        {count}
      </span>
    </Button>
  )
}

interface IFileTreeLabelProps {
  readonly path: string
  readonly status: AppFileStatus
  readonly matches?: IMatches
}

interface IFileListLabelProps extends IFileTreeLabelProps {
  readonly treeView: boolean
  readonly focused: boolean
  readonly manualResolution?: ManualConflictResolution
  readonly availableWidth: number
}

/** Keep the same leading status icon when switching between paths and a tree. */
export function FileListLabel({
  path,
  status,
  matches,
  treeView,
  focused,
  manualResolution,
  availableWidth,
}: IFileListLabelProps) {
  const rowPadding = 10 * 2
  const pathMargin = 5
  const pathWidth =
    availableWidth - rowPadding - pathMargin - token.size - token.marginXXS
  return (
    <Flex
      className="file-list-label"
      align="center"
      gap={token.marginXXS}
      flex={1}
      style={{ minWidth: 0 }}
    >
      <FileIcon
        status={status}
        focused={focused}
        manualResolution={manualResolution}
      />
      {treeView ? (
        <FileTreeLabel path={path} status={status} matches={matches} />
      ) : (
        <PathLabel
          path={path}
          status={status}
          availableWidth={pathWidth}
          matches={matches}
        />
      )}
    </Flex>
  )
}

function FileTreeLabel({ path, status, matches }: IFileTreeLabelProps) {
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

import { Tooltip } from '@heroui/react/tooltip'
import { Button as HeroButton } from '@heroui/react/button'
import * as React from 'react'
import { basename } from 'path'
import { IFileTreeDirectory } from '../../lib/file-tree'
import { getBoolean, setBoolean } from '../../lib/local-storage'
import { IMatches } from '../../lib/fuzzy-find'
import { AppFileStatus, AppFileStatusKind } from '../../models/status'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'
import { ToggleButton } from '@heroui/react/toggle-button'
import { ToggleButtonGroup } from '@heroui/react/toggle-button-group'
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
    <ToggleButtonGroup
      className="file-tree-toggle"
      selectionMode="single"
      disallowEmptySelection
      selectedKeys={[treeView ? 'tree' : 'list']}
      onSelectionChange={keys => {
        if (keys.has('tree') !== treeView) {
          onToggle()
        }
      }}
    >
      <ToggleButton id="list" size="sm">
        <span title="按完整路径列出文件">列表</span>
      </ToggleButton>
      <ToggleButton id="tree" size="sm">
        <span title="按目录层级显示文件">树形</span>
      </ToggleButton>
    </ToggleButtonGroup>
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
    <HeroButton
      variant="ghost"
      size="sm"
      type="button"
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
      <Tooltip delay={400} isDisabled={!path}>
        <Tooltip.Trigger
          role="presentation"
          tabIndex={-1}
          className="folder-name"
          render={props => <span {...props} />}
        >
          {name}
        </Tooltip.Trigger>
        <Tooltip.Content>
          <div className="tooltip-content">{path}</div>
        </Tooltip.Content>
      </Tooltip>
      <span className="folder-count">{count}</span>
    </HeroButton>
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
    <Tooltip
      delay={400}
      isDisabled={!(oldPath ? `${oldPath} → ${path}` : path)}
    >
      <Tooltip.Trigger
        role="presentation"
        tabIndex={-1}
        className="file-tree-label"
        render={props => <span {...props} />}
      >
        <Octicon className="file-tree-icon" symbol={octicons.file} />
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
      </Tooltip.Trigger>
      <Tooltip.Content>
        <div className="tooltip-content">
          {oldPath ? `${oldPath} → ${path}` : path}
        </div>
      </Tooltip.Content>
    </Tooltip>
  )
}

import { Button, Empty, Flex, Input, Spin, Typography } from 'antd'
import * as React from 'react'
import * as Path from 'path'
import { lstat, readdir, readFile } from 'fs/promises'
import { Repository } from '../models/repository'
import type { WorkingDirectoryFileChange } from '../models/status'
import type { ManualConflictResolution } from '../models/manual-conflict-resolution'
import { Dispatcher } from './dispatcher'
import { formatFileError, formatPath } from '../lib/path'
import { shell } from '../lib/app-shell'
import { desktopToken as token } from './lib/antd-theme'
import { FileIcon } from './lib/file-status'
import { FolderIcon } from './lib/file-tree'
import { List } from './lib/list'
import { Octicon } from './octicons'
import * as octicons from './octicons/octicons.generated'

export type WorkspaceSection = 'changes' | 'history' | 'tags' | 'files'

interface IWorkspaceEmptyProps {
  readonly repository: Repository
  readonly dispatcher: Dispatcher
  readonly onNavigate: (section: WorkspaceSection) => void
}

/** Shortcuts shown when the current working directory has no changes. */
export function WorkspaceEmpty({
  repository,
  dispatcher,
  onNavigate,
}: IWorkspaceEmptyProps) {
  const actions = [
    {
      title: '提交历史',
      description: '回顾分支上的提交和文件差异',
      onClick: () => onNavigate('history'),
    },
    {
      title: '目录树',
      description: '查找、查看当前仓库中的文件',
      onClick: () => onNavigate('files'),
    },
    {
      title: '在终端打开',
      description: '在当前仓库目录中启动终端',
      onClick: () => dispatcher.openShell(repository.path),
    },
    {
      title: '在资源管理器显示',
      description: '在系统文件管理器中定位仓库',
      onClick: () => shell.showFolderContents(repository.path),
    },
  ]
  return (
    <Flex
      className="workspace-empty-state"
      vertical={true}
      gap={token.marginLG}
      style={{
        flex: 1,
        minWidth: 0,
        overflow: 'auto',
        padding: token.paddingXL,
      }}
    >
      <Typography.Title
        level={2}
        style={{ margin: 0, fontWeight: token.fontWeightStrong }}
      >
        当前没有文件变动
      </Typography.Title>
      <Typography.Text type="secondary">
        你可以回顾项目记录，或从这里继续工作。
      </Typography.Text>
      <div
        className="workspace-shortcuts"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: token.marginSM,
        }}
      >
        {actions.map(action => (
          <Button
            key={action.title}
            onClick={action.onClick}
            style={{
              height: 'auto',
              padding: token.paddingLG,
              textAlign: 'left',
              whiteSpace: 'normal',
              justifyContent: 'start',
              background: token.colorBgContainer,
              boxShadow: 'none',
            }}
          >
            <Flex
              className="workspace-shortcut-details"
              vertical={true}
              gap={token.marginXS}
            >
              <Typography.Text>{action.title}</Typography.Text>
              <Typography.Text type="secondary">
                {action.description}
              </Typography.Text>
            </Flex>
          </Button>
        ))}
      </div>
    </Flex>
  )
}

interface IWorkspaceTagsProps {
  readonly tags: ReadonlyMap<string, string> | null
  readonly onSelect: (name: string) => void
}

const compareNames = new Intl.Collator(undefined, { numeric: true }).compare

/** Browse local tags without checking out or changing the working directory. */
export function WorkspaceTags({ tags, onSelect }: IWorkspaceTagsProps) {
  const [filter, setFilter] = React.useState('')
  const [activeTag, setActiveTag] = React.useState('')
  const list = React.useRef<List>(null)
  const sortedTags = React.useMemo(
    () => Array.from(tags?.keys() ?? []).sort(compareNames),
    [tags]
  )
  const names = React.useMemo(() => {
    const query = filter.toLocaleLowerCase()
    return query
      ? sortedTags.filter(name => name.toLocaleLowerCase().includes(query))
      : sortedTags
  }, [filter, sortedTags])
  const activeRow = names.indexOf(activeTag)
  return (
    <Flex
      className="workspace-tags-panel"
      vertical={true}
      gap={token.marginXS}
      style={{ flex: 1, minHeight: 0, padding: token.paddingXS }}
    >
      <Input
        placeholder="筛选标签"
        value={filter}
        onChange={event => {
          setFilter(event.target.value)
          setActiveTag('')
          list.current?.scrollToTop()
        }}
        onKeyDown={event => {
          if (event.key === 'ArrowDown' && names.length > 0) {
            event.preventDefault()
            list.current?.focus()
          }
        }}
        allowClear={true}
      />
      <Flex
        className="workspace-tag-list"
        vertical={true}
        style={{ flex: 1, minHeight: 0 }}
      >
        {names.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={filter ? '未找到匹配的标签' : '暂无标签'}
          />
        ) : (
          <List
            ref={list}
            rowCount={names.length}
            rowHeight={token.controlHeight}
            selectedRows={activeRow < 0 ? [] : [activeRow]}
            onSelectedRowChanged={row => setActiveTag(names[row])}
            onRowClick={row => onSelect(names[row])}
            rowRenderer={row => (
              <Button
                className="workspace-tag-item"
                type="text"
                block={true}
                tabIndex={-1}
                icon={<Octicon symbol={octicons.tag} />}
                style={{
                  justifyContent: 'start',
                  background:
                    row === activeRow ? token.colorPrimaryBg : undefined,
                }}
              >
                <Typography.Text
                  ellipsis={{ tooltip: names[row] }}
                  style={{ minWidth: 0 }}
                >
                  {names[row]}
                </Typography.Text>
              </Button>
            )}
          />
        )}
      </Flex>
    </Flex>
  )
}

interface IRepositoryFilesProps {
  readonly repository: Repository
  readonly files: ReadonlyArray<WorkingDirectoryFileChange>
  readonly manualResolutions?: ReadonlyMap<string, ManualConflictResolution>
  readonly dispatcher: Dispatcher
  readonly width: number
}

interface IFileEntry {
  readonly path: string
  readonly name: string
  readonly isDirectory: boolean
}

interface IDirectory {
  readonly expanded: boolean
  readonly entries?: ReadonlyArray<IFileEntry>
}

interface IFileRow extends IFileEntry {
  readonly depth: number
  readonly parent: number
}

function renderFileRow(
  row: IFileRow,
  folder: IDirectory | undefined,
  fileIcon: React.JSX.Element,
  selected: boolean
) {
  const indent = token.paddingXXS + row.depth * token.padding
  return (
    <Button
      className="workspace-file-tree-item"
      type="text"
      size="small"
      block={true}
      tabIndex={-1}
      style={{
        justifyContent: 'start',
        gap: token.marginXXS,
        paddingInlineStart: `min(50%, ${indent}px)`,
        background: selected ? token.colorPrimaryBg : undefined,
      }}
    >
      <span
        className="workspace-file-tree-expander"
        style={{ width: token.fontSizeLG, flex: 'none', display: 'flex' }}
      >
        {row.isDirectory &&
          (folder && !folder.entries ? (
            <Spin size="small" />
          ) : (
            <Octicon
              symbol={
                folder?.expanded ? octicons.chevronDown : octicons.chevronRight
              }
              height={token.fontSize}
            />
          ))}
      </span>
      {fileIcon}
      <Typography.Text
        ellipsis={{ tooltip: formatPath(row.path) }}
        style={{ minWidth: 0 }}
      >
        {row.name}
      </Typography.Text>
    </Button>
  )
}

/** Only expanded directories contribute rows to the virtual list. */
function getVisibleFiles(directories: ReadonlyMap<string, IDirectory>) {
  const rows: IFileRow[] = []
  function append(path: string, depth: number, parent: number) {
    const directory = directories.get(path)
    if (!directory?.expanded || !directory.entries) return
    for (const entry of directory.entries) {
      rows.push({ ...entry, depth, parent })
      if (entry.isDirectory) append(entry.path, depth + 1, rows.length - 1)
    }
  }
  append('', 0, -1)
  return rows
}

/** A lazy directory tree with a text preview for the current working directory. */
export function RepositoryFiles({
  repository,
  files,
  manualResolutions,
  dispatcher,
  width,
}: IRepositoryFilesProps) {
  const [directories, setDirectories] = React.useState(
    new Map<string, IDirectory>()
  )
  const [activePath, setActivePath] = React.useState('')
  const [directoryError, setDirectoryError] = React.useState('')
  const list = React.useRef<List>(null)
  const rows = React.useMemo(() => getVisibleFiles(directories), [directories])
  // Git uses forward slashes while the entries from Path.join use native paths.
  const changesByPath = React.useMemo(
    () => new Map(files.map(file => [Path.normalize(file.path), file])),
    [files]
  )
  const renderFileIcon = (path: string) => {
    const file = changesByPath.get(path)
    return (
      <FileIcon
        status={file?.status}
        manualResolution={file && manualResolutions?.get(file.path)}
      />
    )
  }
  const activeRow = rows.findIndex(row => row.path === activePath)
  const [selected, setSelected] = React.useState('')
  const selectedPath = formatPath(selected)
  const [content, setContent] = React.useState('')
  const [error, setError] = React.useState('')
  const previewRequest = React.useRef(0)
  const loadDirectory = React.useCallback(
    async (relative: string) => {
      setDirectoryError('')
      setDirectories(current =>
        new Map(current).set(relative, { expanded: true })
      )
      try {
        const contents = await readdir(Path.join(repository.path, relative), {
          withFileTypes: true,
        })
        const entries = contents
          .filter(entry => entry.name !== '.git')
          .sort(
            (a, b) =>
              Number(b.isDirectory()) - Number(a.isDirectory()) ||
              compareNames(a.name, b.name)
          )
          .map(entry => ({
            path: Path.join(relative, entry.name),
            name: entry.name,
            isDirectory: entry.isDirectory(),
          }))
        setDirectories(current => {
          // A folder can be collapsed while readdir is in progress.
          const expanded = current.get(relative)?.expanded ?? false
          return new Map(current).set(relative, { expanded, entries })
        })
      } catch (reason) {
        setDirectories(current => {
          const next = new Map(current)
          next.delete(relative)
          return next
        })
        setDirectoryError(formatFileError(reason))
      }
    },
    [repository.path]
  )
  React.useEffect(() => {
    loadDirectory('')
    return () => {
      previewRequest.current++
    }
  }, [loadDirectory])
  const toggleDirectory = (relative: string) => {
    const directory = directories.get(relative)
    if (!directory) {
      loadDirectory(relative)
      return
    }
    setDirectories(current =>
      new Map(current).set(relative, {
        ...directory,
        expanded: !directory.expanded,
      })
    )
  }
  const onTreeKeyDown = (index: number, event: React.KeyboardEvent) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    event.stopPropagation()
    const row = rows[index]
    const right = event.key === 'ArrowRight'
    const expanded = directories.get(row.path)?.expanded ?? false
    if (row.isDirectory && right !== expanded) {
      toggleDirectory(row.path)
      return
    }
    const target = right ? index + 1 : row.parent
    if (target < 0 || (right && rows[target]?.parent !== index)) return
    setActivePath(rows[target].path)
    requestAnimationFrame(() => list.current?.focus())
  }
  const selectFile = async (relative: string) => {
    const request = ++previewRequest.current
    setSelected(relative)
    setContent('')
    setError('')
    try {
      const file = Path.join(repository.path, relative)
      const stat = await lstat(file)
      if (request !== previewRequest.current) return
      if (stat.isSymbolicLink() || stat.size > 1024 * 1024) {
        setError('请在外部编辑器中查看此文件。')
        return
      }
      const data = await readFile(file)
      if (request !== previewRequest.current) return
      if (data.includes(0)) {
        setError('此文件无法以文本预览，请在外部编辑器中打开。')
        return
      }
      setContent(data.toString('utf8'))
    } catch (reason) {
      if (request === previewRequest.current) setError(formatFileError(reason))
    }
  }
  return (
    <>
      <Flex
        className="workspace-file-tree"
        vertical={true}
        style={{
          width,
          flex: 'none',
          minHeight: 0,
          overflow: 'hidden',
          padding: token.paddingXS,
          borderRight: `${token.lineWidth}px solid ${token.colorBorderSecondary}`,
        }}
      >
        <Typography.Text
          strong={true}
          style={{ padding: token.paddingXS, flex: 'none' }}
        >
          目录树
        </Typography.Text>
        {directoryError && (
          <Typography.Text type="danger" ellipsis={{ tooltip: directoryError }}>
            {directoryError}
          </Typography.Text>
        )}
        {rows.length > 0 ? (
          <List
            ref={list}
            rowCount={rows.length}
            rowHeight={token.controlHeightSM}
            selectedRows={activeRow < 0 ? [] : [activeRow]}
            onSelectedRowChanged={index => setActivePath(rows[index].path)}
            onRowKeyDown={onTreeKeyDown}
            onRowClick={index => {
              const row = rows[index]
              if (row.isDirectory) toggleDirectory(row.path)
              else selectFile(row.path)
            }}
            rowRenderer={index => {
              const row = rows[index]
              const folder = directories.get(row.path)
              return renderFileRow(
                row,
                folder,
                row.isDirectory ? (
                  <FolderIcon expanded={folder?.expanded === true} />
                ) : (
                  renderFileIcon(row.path)
                ),
                index === activeRow
              )
            }}
          />
        ) : directories.get('')?.entries ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="此目录为空"
          />
        ) : (
          !directoryError && <Spin size="small" />
        )}
      </Flex>
      <Flex
        className="workspace-file-preview"
        vertical={true}
        style={{ flex: 1, minWidth: 0, minHeight: 0 }}
      >
        {selected ? (
          <>
            <Flex
              className="file-preview-toolbar"
              align="center"
              gap={token.marginXS}
              style={{
                padding: token.paddingXS,
                borderBottom: `${token.lineWidth}px solid ${token.colorBorderSecondary}`,
              }}
            >
              {renderFileIcon(selected)}
              <Typography.Text
                ellipsis={{ tooltip: selectedPath }}
                style={{ minWidth: 0, flex: 1 }}
              >
                {selectedPath}
              </Typography.Text>
              <Button
                size="small"
                onClick={() =>
                  dispatcher.openInExternalEditor(
                    Path.join(repository.path, selected)
                  )
                }
              >
                在编辑器中打开
              </Button>
            </Flex>
            {error ? (
              <Typography.Paragraph style={{ padding: token.paddingLG }}>
                {error}
              </Typography.Paragraph>
            ) : (
              <pre
                style={{
                  flex: 1,
                  overflow: 'auto',
                  margin: 0,
                  padding: token.padding,
                  fontFamily: token.fontFamilyCode,
                  fontSize: token.fontSize,
                }}
              >
                {content}
              </pre>
            )}
          </>
        ) : (
          <Flex
            className="file-preview-placeholder"
            align="center"
            justify="center"
            style={{ flex: 1 }}
          >
            <Empty
              description={error || '选择文件以查看内容'}
              image={Empty.PRESENTED_IMAGE_SIMPLE}
            />
          </Flex>
        )}
      </Flex>
    </>
  )
}

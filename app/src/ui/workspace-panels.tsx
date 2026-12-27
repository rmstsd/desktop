import {
  Button,
  Empty,
  Flex,
  Input,
  Tree,
  Typography,
  type TreeDataNode,
} from 'antd'
import * as React from 'react'
import * as Path from 'path'
import { lstat, readdir, readFile } from 'fs/promises'
import { Repository } from '../models/repository'
import { Dispatcher } from './dispatcher'
import { shell } from '../lib/app-shell'
import { desktopToken as token } from './lib/antd-theme'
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
            <Flex vertical={true} gap={token.marginXS}>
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

/** Browse local tags without checking out or changing the working directory. */
export function WorkspaceTags({ tags, onSelect }: IWorkspaceTagsProps) {
  const [filter, setFilter] = React.useState('')
  const names = Array.from(tags?.keys() ?? [])
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .filter(name =>
      name.toLocaleLowerCase().includes(filter.toLocaleLowerCase())
    )
  return (
    <Flex
      vertical={true}
      gap={token.marginXS}
      style={{ flex: 1, minHeight: 0, padding: token.paddingXS }}
    >
      <Input
        placeholder="筛选标签"
        value={filter}
        onChange={event => setFilter(event.target.value)}
        allowClear={true}
      />
      <Flex vertical={true} style={{ overflow: 'auto', minHeight: 0 }}>
        {names.map(name => (
          <Button
            key={name}
            type="text"
            onClick={() => onSelect(name)}
            icon={<Octicon symbol={octicons.tag} />}
            style={{ justifyContent: 'start', flex: 'none' }}
          >
            <Typography.Text
              ellipsis={{ tooltip: name }}
              style={{ minWidth: 0 }}
            >
              {name}
            </Typography.Text>
          </Button>
        ))}
        {names.length === 0 && (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={filter ? '未找到匹配的标签' : '暂无标签'}
          />
        )}
      </Flex>
    </Flex>
  )
}

interface IRepositoryFilesProps {
  readonly repository: Repository
  readonly dispatcher: Dispatcher
  readonly width: number
}

/** A lazy directory tree with a text preview for the current working directory. */
export function RepositoryFiles({
  repository,
  dispatcher,
  width,
}: IRepositoryFilesProps) {
  const [nodes, setNodes] = React.useState<TreeDataNode[]>([])
  const [selected, setSelected] = React.useState('')
  const [content, setContent] = React.useState('')
  const [error, setError] = React.useState('')
  const previewRequest = React.useRef(0)
  const loadDirectory = React.useCallback(
    async (relative: string) => {
      const entries = await readdir(Path.join(repository.path, relative), {
        withFileTypes: true,
      })
      return entries
        .filter(entry => entry.name !== '.git')
        .sort(
          (a, b) =>
            Number(b.isDirectory()) - Number(a.isDirectory()) ||
            a.name.localeCompare(b.name, undefined, { numeric: true })
        )
        .map(entry => ({
          key: Path.join(relative, entry.name),
          title: entry.name,
          isLeaf: !entry.isDirectory(),
        }))
    },
    [repository.path]
  )
  React.useEffect(() => {
    let active = true
    setNodes([])
    setSelected('')
    loadDirectory('')
      .then(value => {
        if (active) setNodes(value)
      })
      .catch(reason => {
        if (active) setError(String(reason.message ?? reason))
      })
    return () => {
      active = false
      previewRequest.current++
    }
  }, [loadDirectory])
  const loadChildren = async (node: TreeDataNode) => {
    try {
      const children = await loadDirectory(String(node.key))
      const update = (items: TreeDataNode[]): TreeDataNode[] =>
        items.map(item =>
          item.key === node.key
            ? { ...item, children }
            : item.children
              ? { ...item, children: update(item.children) }
              : item
        )
      setNodes(previous => update(previous))
    } catch (reason) {
      setError(String(reason.message ?? reason))
    }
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
      if (request === previewRequest.current)
        setError(String(reason.message ?? reason))
    }
  }
  return (
    <>
      <Flex
        vertical={true}
        style={{
          width,
          flex: 'none',
          minHeight: 0,
          overflow: 'auto',
          padding: token.paddingXS,
          borderRight: `${token.lineWidth}px solid ${token.colorBorderSecondary}`,
        }}
      >
        <Typography.Text strong={true} style={{ padding: token.paddingXS }}>
          目录树
        </Typography.Text>
        <Tree.DirectoryTree
          treeData={nodes}
          loadData={loadChildren}
          onSelect={(keys, info) => {
            if (info.node.isLeaf && keys[0]) selectFile(String(keys[0]))
          }}
        />
      </Flex>
      <Flex vertical={true} style={{ flex: 1, minWidth: 0, minHeight: 0 }}>
        {selected ? (
          <>
            <Flex
              align="center"
              justify="space-between"
              gap={token.marginXS}
              style={{
                padding: token.paddingXS,
                borderBottom: `${token.lineWidth}px solid ${token.colorBorderSecondary}`,
              }}
            >
              <Typography.Text
                ellipsis={{ tooltip: selected }}
                style={{ minWidth: 0 }}
              >
                {selected}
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
          <Flex align="center" justify="center" style={{ flex: 1 }}>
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

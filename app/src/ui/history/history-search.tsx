import * as React from 'react'
import {
  Button,
  Checkbox,
  Dropdown,
  Flex,
  Input,
  Space,
  Spin,
  Typography,
  type InputRef,
  type MenuProps,
} from 'antd'
import type { IHistorySearchResult } from '../../lib/app-state'
import type {
  HistorySearchField,
  IHistorySearchQuery,
} from '../../lib/git/history-search'
import { desktopToken as token } from '../lib/antd-theme'
import { showEditMenu } from '../lib/edit-menu'
import {
  Octicon,
  chevronDown,
  chevronUp,
  filter,
  history,
  search,
} from '../octicons'

const fields = {
  all: '全部',
  message: '消息',
  sha: 'SHA',
  author: '作者',
  content: '内容',
} as const

const placeholders = {
  all: '全部历史（不含内容）',
  message: '提交消息',
  sha: '提交 SHA',
  author: '作者姓名或邮箱',
  content: '文件变更内容',
}

interface IHistorySearchProps {
  readonly result?: IHistorySearchResult
  readonly compact?: boolean
  readonly selectedSHA?: string
  readonly scopeControl?: React.ReactNode
  readonly onSearch: (
    query: IHistorySearchQuery | undefined,
    signal: AbortSignal
  ) => Promise<void>
  readonly onSelect: (sha: string) => void
}

const initialQuery: IHistorySearchQuery = {
  text: '',
  field: 'all',
  allHistory: true,
  onlyMatches: true,
}

function placeholder(
  { field, allHistory }: IHistorySearchQuery,
  compact = false
) {
  if (compact && field === 'all') {
    return allHistory ? '回车搜索全部历史…' : '筛选已加载提交…'
  }
  if (compact && field === 'author') {
    return allHistory ? '回车搜作者或邮箱…' : '筛选作者或邮箱…'
  }
  if (compact && field === 'content') {
    return '回车搜索变更内容…'
  }
  if (allHistory) {
    return `回车搜索${placeholders[field]}…`
  }
  if (field === 'content') {
    return '回车搜索已加载提交的变更内容…'
  }
  return field === 'all'
    ? '筛选已加载提交（不含内容）…'
    : `筛选${placeholders[field]}…`
}

export function HistorySearch({
  result,
  compact,
  selectedSHA,
  scopeControl,
  onSearch,
  onSelect,
}: IHistorySearchProps) {
  const [query, setQuery] = React.useState(result?.query ?? initialQuery)
  const [open, setOpen] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState(false)
  const input = React.useRef<InputRef>(null)
  const request = React.useRef<AbortController | undefined>(undefined)
  const timer = React.useRef<number | undefined>(undefined)
  const previousResult = React.useRef(result)
  const composing = React.useRef(false)
  const { field, allHistory, onlyMatches } = query
  const matchingOnly = allHistory || onlyMatches

  const cancel = React.useCallback(() => {
    window.clearTimeout(timer.current)
    request.current?.abort()
    request.current = undefined
  }, [])
  React.useEffect(() => cancel, [cancel])

  // Re-selecting the same branch clears its results without remounting the input.
  React.useEffect(() => {
    const previous = previousResult.current
    previousResult.current = result
    if (previous && !result) {
      setQuery(draft =>
        draft.text.trim() === previous.query.text
          ? { ...draft, text: '' }
          : draft
      )
    }
  }, [result])

  const run = async (next: IHistorySearchQuery) => {
    cancel()
    const controller = new AbortController()
    request.current = controller
    const text = next.text.trim()
    setBusy(Boolean(text && (next.allHistory || next.field === 'content')))
    setError(false)
    try {
      await onSearch(text ? { ...next, text } : undefined, controller.signal)
    } catch (reason) {
      if (!controller.signal.aborted) {
        log.warn('History search failed', reason)
        setError(true)
      }
    } finally {
      if (!controller.signal.aborted) {
        request.current = undefined
        setBusy(false)
      }
    }
  }

  const update = (change: Partial<IHistorySearchQuery>) => {
    cancel()
    setBusy(false)
    setError(false)
    const next = { ...query, ...change }
    setQuery(next)
    if (composing.current) {
      return
    }
    if (!next.text.trim()) {
      if (result || query.text.trim()) {
        run(next)
      }
    } else if (!next.allHistory && next.field !== 'content') {
      timer.current = window.setTimeout(() => run(next), 120)
    } else if (change.text === undefined && result) {
      run(next)
    } else if (result && next.text.trim() !== result.query.text) {
      // While waiting for Enter, never present stale hits as matches for a new draft.
      run({ ...next, text: '' })
    }
  }

  const active =
    result &&
    !error &&
    result.query.text === query.text.trim() &&
    result.query.field === field &&
    result.query.allHistory === allHistory &&
    result.query.onlyMatches === onlyMatches
  const matches = active ? result.matches : []
  const current =
    !matchingOnly && selectedSHA ? matches.indexOf(selectedSHA) : -1
  const navigate = (direction: number) => {
    const index = current < 0 && direction < 0 ? 0 : current
    onSelect(matches[(index + direction + matches.length) % matches.length])
  }

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (
      composing.current ||
      event.nativeEvent.isComposing ||
      event.keyCode === 229
    ) {
      return
    }
    const canNavigate = !matchingOnly && matches.length > 0
    if (event.key === 'Escape') {
      update({ text: '' })
    } else if (event.key === 'Enter') {
      if (canNavigate) {
        navigate(event.shiftKey ? -1 : 1)
      } else {
        run(query)
      }
    } else if (
      canNavigate &&
      (event.key === 'ArrowUp' || event.key === 'ArrowDown')
    ) {
      navigate(event.key === 'ArrowUp' ? -1 : 1)
    } else {
      return
    }
    event.stopPropagation()
    event.preventDefault()
  }

  const option = (icon: typeof history, label: string, checked: boolean) => (
    <Flex className="history-search-mode" align="center" gap={token.marginXXS}>
      <Octicon symbol={icon} height={token.fontSize} />
      <span style={{ flex: 1 }}>{label}</span>
      <Checkbox
        checked={checked}
        tabIndex={-1}
        style={{ pointerEvents: 'none' }}
      />
    </Flex>
  )
  const menu: MenuProps = {
    selectable: true,
    selectedKeys: [field],
    items: [
      {
        type: 'group',
        label: '搜索字段',
        children: Object.entries(fields).map(([key, label]) => ({
          key,
          label,
          style:
            key === field
              ? { background: token.colorFillSecondary, color: token.colorText }
              : undefined,
        })),
      },
      { type: 'divider' },
      {
        type: 'group',
        label: '搜索方式',
        children: [
          {
            key: 'allHistory',
            label: option(history, '搜索全部历史', allHistory),
          },
          {
            key: 'onlyMatches',
            disabled: allHistory,
            label: option(filter, '仅显示匹配提交', matchingOnly),
            style: { opacity: allHistory ? token.opacityLoading : 1 },
          },
        ],
      },
    ],
    onClick: ({ key }) => {
      if (key === 'allHistory') {
        update({ allHistory: !allHistory })
      } else if (key === 'onlyMatches') {
        update({ onlyMatches: !onlyMatches })
      } else {
        update({ field: key as HistorySearchField })
        setOpen(false)
        input.current?.focus()
      }
    },
  }

  return (
    <Flex
      className="history-scope-controls"
      vertical={true}
      gap={token.marginXXS}
      style={{
        flex: 'none',
        paddingInline: token.paddingXS,
        paddingBlock: token.paddingXXS,
        borderBottom: `${token.lineWidth}px solid ${token.colorBorderSecondary}`,
      }}
    >
      <Space.Compact className="history-search-bar" block={true} size="small">
        {scopeControl}
        <Dropdown
          menu={menu}
          open={open}
          trigger={['click']}
          placement="bottomLeft"
          autoFocus={true}
          classNames={{ root: 'history-search-menu' }}
          styles={{
            root: { width: 'max-content' },
            menu: { padding: token.paddingXXS / 2 },
            item: {
              paddingBlock: token.paddingXXS / 2,
              paddingInline: token.paddingXXS,
            },
          }}
          onOpenChange={(next, info) => {
            if (info.source === 'trigger') setOpen(next)
          }}
        >
          <Button
            className="history-search-field"
            style={{
              flex: 'none',
              background: token.colorBgLayout,
              gap: token.marginXXS,
              paddingInline: token.paddingXS,
            }}
          >
            <Octicon
              symbol={allHistory ? history : search}
              height={token.fontSize}
            />
            <span>{fields[field]}</span>
            <Octicon
              symbol={open ? chevronUp : chevronDown}
              height={token.fontSizeSM}
            />
          </Button>
        </Dropdown>
        <Input
          className="history-search-input"
          ref={input}
          value={query.text}
          onChange={event => update({ text: event.target.value })}
          onCompositionStart={() => {
            composing.current = true
            cancel()
          }}
          onCompositionEnd={event => {
            composing.current = false
            update({ text: event.currentTarget.value })
          }}
          onKeyDown={onKeyDown}
          onContextMenu={showEditMenu}
          placeholder={placeholder(query, compact)}
          title={compact ? placeholder(query) : undefined}
          allowClear={true}
          spellCheck={false}
          style={{ flex: 1, minWidth: 0 }}
          suffix={
            <span
              className="history-search-count"
              style={{ color: token.colorTextSecondary }}
            >
              {busy && !active ? (
                <Spin size="small" />
              ) : active && matchingOnly ? (
                `${matches.length} 条`
              ) : null}
            </span>
          }
        />
      </Space.Compact>
      {error && (
        <Typography.Text type="danger">
          搜索失败，请按回车重试。
        </Typography.Text>
      )}
      {active && !matchingOnly && (
        <Flex
          className="history-search-navigation"
          align="center"
          justify="end"
          gap={token.marginXXS}
        >
          <Typography.Text type="secondary">
            {!matches.length
              ? '未找到匹配提交'
              : current < 0
                ? `${matches.length} 条匹配`
                : `${current + 1} / ${matches.length}`}
          </Typography.Text>
          {matches.length > 0 && (
            <>
              <Button
                type="text"
                size="small"
                title="上一个匹配提交"
                onClick={() => navigate(-1)}
                icon={<Octicon symbol={chevronUp} />}
              />
              <Button
                type="text"
                size="small"
                title="下一个匹配提交"
                onClick={() => navigate(1)}
                icon={<Octicon symbol={chevronDown} />}
              />
            </>
          )}
        </Flex>
      )}
    </Flex>
  )
}

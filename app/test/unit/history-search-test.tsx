import assert from 'node:assert/strict'
import { describe, it, mock } from 'node:test'
import type * as React from 'react'
import { Button } from 'antd'
import '../helpers/ui/setup'
import { fireEvent, render, waitFor } from '@testing-library/react'
import { HistorySearch } from '../../src/ui/history/history-search'
import type { IHistorySearchQuery } from '../../src/lib/git/history-search'
import type { IHistorySearchResult } from '../../src/lib/app-state'

const query: IHistorySearchQuery = {
  field: 'all',
  text: 'sample',
  allHistory: true,
  onlyMatches: true,
}

const result: IHistorySearchResult = {
  query,
  originalCommitSHAs: ['a', 'b', 'c'],
  originalSelection: { shas: ['b'], isContiguous: true },
  matches: ['a', 'c'],
}

function setup(
  initial?: IHistorySearchResult,
  scopeControl?: React.ReactNode
) {
  const onSearch = mock.fn(
    async (_query: IHistorySearchQuery | undefined, _signal: AbortSignal) => {}
  )
  const onSelect = mock.fn((_sha: string) => {})
  const view = (result?: IHistorySearchResult) => (
    <HistorySearch
      result={result}
      selectedSHA="a"
      scopeControl={scopeControl}
      onSearch={onSearch}
      onSelect={onSelect}
    />
  )
  const ui = render(view(initial))
  const input = ui.getByRole('textbox') as HTMLInputElement
  const type = (value: string) => fireEvent.change(input, { target: { value } })
  const key = (key: string) => fireEvent.keyDown(input, { key })
  return { ui, input, key, type, onSearch, onSelect, view }
}

describe('History search controls', () => {
  it('renders the supplied history scope control alongside search', () => {
    const { ui } = setup(undefined, <Button>所有分支</Button>)
    assert.ok(ui.getByRole('button', { name: '所有分支' }))
    assert.ok(ui.getByRole('textbox'))
  })

  it('submits the full history only on Enter, after composition has ended', () => {
    const { ui, type, input, key, onSearch } = setup()
    assert.ok(input.closest('.history-scope-controls'))
    assert.equal(ui.queryByRole('combobox'), null)
    assert.equal(input.placeholder, '回车搜索全部历史（不含内容）…')
    fireEvent.compositionStart(input)
    type('示例')
    key('Enter')
    fireEvent.compositionEnd(input)
    type(' sample ')
    assert.equal(onSearch.mock.callCount(), 0)
    key('Enter')
    assert.deepEqual(onSearch.mock.calls[0].arguments[0], query)
    key('Escape')
    assert.equal(input.value, '')
    assert.equal(onSearch.mock.calls[1].arguments[0], undefined)
  })

  it('offers the field menu and applies the selected field to the query', async t => {
    // Use rc-overflow's animation frame fallback. Node's message ports keep
    // the test process alive after the dropdown has unmounted in jsdom.
    const { MessageChannel } = globalThis
    Object.assign(globalThis, { MessageChannel: undefined })
    t.after(() => {
      Object.assign(globalThis, { MessageChannel })
    })
    const { ui, input, key, type, onSearch } = setup()
    fireEvent.click(ui.getByRole('button', { name: /全部/ }))
    const author = await ui.findByText('作者')
    for (const label of [
      '搜索字段',
      '消息',
      'SHA',
      '内容',
      '搜索方式',
      '搜索全部历史',
      '仅显示匹配提交',
    ]) {
      assert.ok(ui.getByText(label))
    }
    fireEvent.click(author)
    assert.equal(input.placeholder, '回车搜索作者姓名或邮箱…')
    type('author@example.invalid')
    key('Enter')
    assert.deepEqual(onSearch.mock.calls[0].arguments[0], {
      ...query,
      field: 'author',
      text: 'author@example.invalid',
    })
    ui.unmount()
  })

  it('debounces local search, then cycles through matches within the full list', async () => {
    const contextQuery = { ...query, allHistory: false, onlyMatches: false }
    const { ui, type, key, view, onSearch, onSelect } = setup({
      ...result,
      query: contextQuery,
    })
    assert.ok(ui.getByText('1 / 2'))
    key('ArrowUp')
    key('ArrowDown')
    key('Enter')
    assert.deepEqual(
      onSelect.mock.calls.map(call => call.arguments[0]),
      ['c', 'c', 'c']
    )
    type('first')
    type('second')
    await waitFor(() => assert.equal(onSearch.mock.callCount(), 1))
    assert.deepEqual(onSearch.mock.calls[0].arguments[0], {
      ...contextQuery,
      text: 'second',
    })
    ui.rerender(
      view({
        ...result,
        query: { ...contextQuery, text: 'second' },
        matches: [],
      })
    )
    assert.ok(ui.getByText('未找到匹配提交'))
    key('ArrowDown')
    assert.equal(onSelect.mock.callCount(), 3)
  })

  it('shows the hit count while the selected diff is loading, then clears stale hits on edit', () => {
    const { ui, view, input, type, key, onSearch } = setup()
    onSearch.mock.mockImplementation(() => new Promise(() => {}))
    type(query.text)
    key('Enter')
    ui.rerender(view(result))
    assert.ok(ui.getByText('2 条'))
    type('new draft')
    assert.equal(onSearch.mock.calls[1].arguments[0], undefined)
    ui.rerender(view())
    assert.equal(input.value, 'new draft')
    assert.equal(ui.queryByText('2 条'), null)
  })

  it('waits for Enter even for content searches limited to loaded commits', () => {
    const { input, key, type, onSearch } = setup({
      ...result,
      query: { ...query, allHistory: false, field: 'content' },
    })
    type('items[0] + count')
    assert.match(input.placeholder, /回车搜索已加载提交/)
    assert.equal(onSearch.mock.callCount(), 1)
    assert.equal(onSearch.mock.calls[0].arguments[0], undefined)
    key('Enter')
    assert.deepEqual(onSearch.mock.calls[1].arguments[0], {
      text: 'items[0] + count',
      field: 'content',
      allHistory: false,
      onlyMatches: true,
    })
  })

  it('cancels pending work when a new search starts or the sidebar is removed', () => {
    const { ui, type, key, onSearch } = setup()
    onSearch.mock.mockImplementation(() => new Promise(() => {}))
    type('first')
    key('Enter')
    const first = onSearch.mock.calls[0].arguments[1]
    type('second')
    assert.equal(first.aborted, true)
    key('Enter')
    const second = onSearch.mock.calls[1].arguments[1]
    assert.equal(second.aborted, false)
    ui.unmount()
    assert.equal(second.aborted, true)
  })
})

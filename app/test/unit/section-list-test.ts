import assert from 'node:assert/strict'
import { createElement, createRef, useState } from 'react'
import '../helpers/ui/setup'
import { act, fireEvent, render } from '@testing-library/react'
import { beforeEach, describe, it, type TestContext } from 'node:test'

import { SectionFilterList } from '../../src/ui/lib/section-filter-list'
import { SectionList } from '../../src/ui/lib/list/section-list'
import { List } from '../../src/ui/lib/list/list'
import { mouseScroller } from '../../src/lib/mouse-scroller'

// A line-mode wheel event moves the Monaco list by 50px per unit.
function wheel(container: HTMLElement, distance: number) {
  const target = container.querySelector('.monaco-scrollable-element')
  assert.ok(target)
  fireEvent.wheel(target, { deltaY: distance / 50, deltaMode: 1 })
}

describe('section-list', () => {
  beforeEach((t: TestContext) => {
    t.mock.getter(HTMLElement.prototype, 'offsetWidth', () => 320)
    t.mock.getter(HTMLElement.prototype, 'offsetHeight', () => 240)
  })

  const defaults = {
    selectedRows: [],
    rowRenderer: ({ section, row }: { section: number; row: number }) =>
      createElement('span', null, `${section}-${row}`),
  }

  it('places variable-height rows across section boundaries in a single Monaco list', () => {
    const view = render(
      createElement(SectionList, {
        ...defaults,
        rowCount: [2, 0, 2],
        rowHeight: ({ index }) => (index.row === 0 ? 30 : 46),
      })
    )

    assert.equal(view.container.querySelectorAll('.monaco-list').length, 1)
    assert.equal(
      view.getByText('2-0').closest<HTMLElement>('.monaco-list-row')?.style.top,
      '76px'
    )
    assert.equal(
      view.getByText('2-1').closest<HTMLElement>('.monaco-list-row')?.style.top,
      '106px'
    )
  })

  it('moves focus across recycled rows and skips headers and empty sections', () => {
    function Picker() {
      const [selected, select] = useState({ section: 3, row: 80 })
      return createElement(SectionList, {
        ...defaults,
        rowCount: [0, 5, 0, 100],
        rowHeight: 30,
        selectedRows: [selected],
        sectionHasHeader: () => true,
        canSelectRow: ({ row }) => row !== 0,
        onSelectedRowChanged: select,
      })
    }
    const view = render(createElement(Picker))
    const move = (key: string, expected: string) => {
      const selected = view.container.querySelector('.list-item.selected')
      assert.ok(selected)
      fireEvent.keyDown(selected, { key })
      assert.equal(document.activeElement?.textContent, expected)
      assert.ok(document.activeElement?.classList.contains('selected'))
    }
    move('Home', '1-1')
    assert.ok(view.getByText('1-0'))
    move('PageDown', '3-3')
    move('PageUp', '1-1')
    move('End', '3-99')
  })

  it('renders the correct section after a large scroll and a filter change', () => {
    const view = render(
      createElement(SectionList, {
        ...defaults,
        rowCount: [300, 0, 700],
        rowHeight: 30,
      })
    )
    wheel(view.container, 27000)
    assert.equal(view.container.querySelectorAll('.list-item').length, 8)
    assert.ok(view.getByText('2-600'))
    assert.equal(view.queryByText('0-0'), null)

    view.rerender(
      createElement(SectionList, {
        ...defaults,
        rowCount: [0, 3],
        rowHeight: 30,
        setScrollTop: 27000,
      })
    )
    assert.ok(view.getByText('1-0'))
    assert.ok(view.getByText('1-2'))
  })

  it('prioritizes a new filter over a saved position while waiting for rows', () => {
    const ref = createRef<SectionList>()
    const props = { ...defaults, ref, rowHeight: 30, setScrollTop: 1500 }
    const view = render(createElement(SectionList, { ...props, rowCount: [0] }))
    act(() => ref.current?.scrollToTop())
    view.rerender(createElement(SectionList, { ...props, rowCount: [500] }))
    assert.ok(view.getByText('0-0'))
  })

  it('reveals a late selection after clearing the filter without moving focus', () => {
    const items = Array.from({ length: 500 }, (_, index) => {
      const id = `branch-${index}`
      return { id, text: [id] }
    })
    function Picker() {
      const [filterText, setFilterText] = useState('')
      return createElement(SectionFilterList, {
        groups: [{ identifier: 'branches', items }],
        selectedItem: items[499],
        revealSelection: true,
        rowHeight: 30,
        renderItem: item => createElement('span', null, item.id),
        invalidationProps: {},
        filterText,
        onFilterTextChanged: setFilterText,
      })
    }
    const view = render(createElement(Picker))
    const filter = view.getByRole('textbox')
    assert.ok(view.getByText('branch-499'))
    fireEvent.change(filter, { target: { value: 'branch-4' } })
    assert.ok(view.getByText('branch-4'))
    assert.equal(view.queryByText('branch-499'), null)
    assert.equal(document.activeElement, filter)
    fireEvent.change(filter, { target: { value: '' } })
    assert.ok(view.getByText('branch-499').closest('.list-item.selected'))
    assert.equal(document.activeElement, filter)
  })

  it('keeps a visible target in a shorter viewport unless scrolled away', t => {
    let height = 240
    t.mock.getter(HTMLElement.prototype, 'offsetHeight', () => height)
    const resizeObserver = t.mock.method(globalThis, 'ResizeObserver')
    const view = render(
      createElement(SectionList, {
        ...defaults,
        rowCount: [500],
        rowHeight: 30,
        scrollToRow: { section: 0, row: 450 },
      })
    )
    const {
      arguments: [onResize],
      result: observer,
    } = resizeObserver.mock.calls[0]
    assert.ok(observer)
    assert.ok(view.getByText('0-450'))
    height = 120
    act(() => onResize([], observer))
    assert.ok(view.getByText('0-450'))
    assert.equal(view.container.querySelectorAll('.list-item').length, 4)
    wheel(view.container, -15000)
    assert.ok(view.getByText('0-0'))
    height = 60
    act(() => onResize([], observer))
    assert.ok(view.getByText('0-0'))
    assert.equal(view.queryByText('0-450'), null)
  })

  it('refreshes equally sized results during scrolling without restoring twice', () => {
    let scrollTop = 0
    const onScroll = (top: number) => {
      scrollTop = top
    }
    const props = {
      ...defaults,
      onScroll,
      rowCount: [500],
      rowHeight: 30,
      setScrollTop: 1500,
    }
    const view = render(createElement(SectionList, props))
    assert.equal(scrollTop, 1500)
    wheel(view.container, 7500)
    assert.ok(view.getByText('0-300'))
    view.rerender(
      createElement(SectionList, {
        ...props,
        invalidationProps: { filter: 'new' },
        rowRenderer: ({ row }) => createElement('span', null, `new-${row}`),
      })
    )
    assert.equal(scrollTop, 9000)
    assert.ok(view.getByText('new-300'))
  })
})

describe('virtual scrolling', () => {
  beforeEach((t: TestContext) => {
    t.mock.getter(HTMLElement.prototype, 'offsetWidth', () => 320)
    t.mock.getter(HTMLElement.prototype, 'offsetHeight', () => 240)
  })

  it('renders updated history immediately after a fast reversal', () => {
    const history = (branch: string) =>
      createElement(List, {
        rowHeight: 50,
        rowCount: 500,
        selectedRows: [],
        invalidationProps: { branch },
        rowRenderer: index => createElement('span', null, `${branch}-${index}`),
      })
    const view = render(history('main'))
    let current = 0
    for (const index of [390, 50, 375]) {
      wheel(view.container, (index - current) * 50)
      current = index
      assert.ok(view.getByText(`main-${index}`))
    }
    view.rerender(history('feature'))
    assert.ok(view.getByText('feature-375'))
  })

  it('only renders newly visible rows when scrolling by one row', () => {
    const rendered: number[] = []
    const view = render(
      createElement(List, {
        rowCount: 500,
        rowHeight: 30,
        selectedRows: [],
        rowRenderer: index => {
          rendered.push(index)
          return createElement('span', null, index)
        },
      })
    )
    rendered.length = 0
    wheel(view.container, 30)
    assert.deepEqual(rendered, [8])
    assert.equal(view.queryByText('0'), null)
    assert.ok(view.getByText('8'))
  })

  it('keeps keyboard activation on buttons inside a virtual row', () => {
    let clicked = false
    const view = render(
      createElement(List, {
        rowCount: 1,
        rowHeight: 30,
        selectedRows: [0],
        onRowClick: () => {
          clicked = true
        },
        rowRenderer: () => createElement('button', null, 'Edit'),
      })
    )
    const button = view.getByText('Edit')
    assert.equal(fireEvent.keyDown(button, { key: 'Enter' }), true)
    assert.equal(fireEvent.keyDown(button, { key: ' ' }), true)
    assert.equal(clicked, false)
  })

  it('scrolls the Monaco widget while dragging near its bottom edge', (t: TestContext) => {
    const view = render(
      createElement(List, {
        rowCount: 500,
        rowHeight: 30,
        selectedRows: [],
        rowRenderer: index => createElement('span', null, index),
      })
    )
    const list = view.container.querySelector<HTMLElement>('.monaco-list')
    assert.ok(list)
    t.mock.method(list, 'getBoundingClientRect', () => ({
      top: 0,
      bottom: 240,
    }))
    act(() => {
      mouseScroller.setupMouseScroll(view.getByText('7'), 235)
      mouseScroller.clearScrollTimer()
    })
    assert.equal(view.queryByText('0'), null)
    assert.ok(view.getByText('8'))
  })

  it('returns to the top after filtering history without moving focus', () => {
    const ref = createRef<List>()
    const view = render(
      createElement(List, {
        ref,
        rowCount: 500,
        rowHeight: 30,
        selectedRows: [250],
        rowRenderer: index => createElement('span', null, `item-${index}`),
      })
    )
    assert.ok(view.getByText('item-250'))
    assert.equal(view.queryByText('item-0'), null)
    const active = document.activeElement
    act(() => ref.current?.scrollToTop())
    assert.ok(view.getByText('item-0'))
    assert.equal(document.activeElement, active)
  })
})

import assert from 'node:assert/strict'
import { afterEach, describe, it, mock } from 'node:test'
import '../helpers/ui/setup'
import { fireEvent, render } from '@testing-library/react'
import { CloningRepository } from '../../src/models/cloning-repository'
import { Repository } from '../../src/models/repository'
import { RepositoryTabs } from '../../src/ui/repositories-list/repository-tabs'
import type { Repositoryish } from '../../src/ui/repositories-list/group-repositories'

const orderKey = 'repository-tab-order'
const alpha = new Repository('/one/alpha', 1, null, false)
const beta = new Repository('/two/beta', 2, null, false, 'long beta name')
const gamma = new Repository('/three/gamma', 3, null, false)
const repos = [alpha, beta, gamma]

function setup(initial: ReadonlyArray<Repositoryish> = repos) {
  const select = mock.fn()
  const context = mock.fn()
  const add = mock.fn()
  const view = (repositories: ReadonlyArray<Repositoryish>) => (
    <RepositoryTabs
      repositories={repositories}
      selectedRepository={beta}
      localRepositoryStateLookup={
        new Map([[1, { changedFilesCount: 1, aheadBehind: null }]])
      }
      onSelect={select}
      onContextMenu={context}
      onAdd={add}
    />
  )
  const ui = render(view(initial))
  const strip = ui.getByRole('tablist')
  const scroller = strip.parentElement!
  const tabs = () =>
    Array.from(strip.querySelectorAll<HTMLButtonElement>('button'))
  const names = () => tabs().map(t => t.textContent)
  const refresh = (next: ReadonlyArray<Repositoryish>) =>
    ui.rerender(view(next))
  const [a, b, c] = tabs()
  scroller.getBoundingClientRect = () => new window.DOMRect(0, 0, 268, 30)
  a.getBoundingClientRect = () => new window.DOMRect(0, 0, 72, 30)
  b.getBoundingClientRect = () => new window.DOMRect(72, 0, 132, 30)
  c.getBoundingClientRect = () => new window.DOMRect(204, 0, 64, 30)
  return {
    ui,
    strip,
    scroller,
    tabs,
    names,
    refresh,
    a,
    b,
    c,
    select,
    context,
    add,
  }
}

const pointer = {
  pointerId: 1,
  button: 0,
  buttons: 1,
  isPrimary: true,
  clientY: 15,
}
const down = (element: Element, clientX: number) =>
  fireEvent.pointerDown(element, { ...pointer, clientX })
const move = (clientX: number) =>
  fireEvent.pointerMove(document.body, { ...pointer, clientX })
const up = (clientX: number) =>
  fireEvent.pointerUp(document.body, { ...pointer, clientX, buttons: 0 })

describe('仓库标签排序', () => {
  afterEach(() => localStorage.removeItem(orderKey))

  it('标签间无额外间距或分隔节点，排序后保留选中状态', () => {
    const { a, b, c, strip } = setup()
    const adjacent = () => [
      ...strip.querySelectorAll('.repository-tab-label + .repository-tab-label'),
    ]
    assert.equal(strip.style.gap, '')
    assert.deepEqual(adjacent(), [b, c])
    assert.ok(b.classList.contains('selected'))
    fireEvent.keyDown(b, { key: 'ArrowLeft', ctrlKey: true, shiftKey: true })
    assert.deepEqual(adjacent(), [a, c])
    assert.ok(b.classList.contains('selected'))
  })

  it('拖动标签文字跨过多个标签，预览期间不改顺序，松手后保留当前仓库', () => {
    const { a, b, c, tabs, refresh, select } = setup()
    down(a.querySelector('.repository-tab-name')!, 36)
    move(236)
    assert.deepEqual(tabs(), [a, b, c])
    assert.ok(a.classList.contains('dragging'))
    assert.equal(b.style.transform, 'translateX(-72px)')
    assert.equal(c.style.transform, 'translateX(-72px)')
    assert.equal(localStorage.getItem(orderKey), null)
    refresh([...repos])
    up(236)
    fireEvent.click(a, { detail: 1 })
    assert.deepEqual(tabs(), [b, c, a])
    assert.equal(localStorage.getItem(orderKey), '["2","3","1"]')
    assert.equal(select.mock.callCount(), 0)
    assert.equal(document.activeElement, a)
    assert.ok(b.classList.contains('selected'))
    assert.ok(a.querySelector('.repository-tab-modified'))
    assert.ok(
      tabs().every(t => !t.style.transform && !t.classList.contains('dragging'))
    )
  })

  it('反向移动时收回旧的预览，拖回原位不会保存', () => {
    const { a, b, c, tabs } = setup()
    down(b, 138)
    move(262)
    assert.equal(c.style.transform, 'translateX(-132px)')
    move(12)
    assert.equal(c.style.transform, '')
    assert.equal(a.style.transform, 'translateX(132px)')
    move(138)
    up(138)
    assert.deepEqual(tabs(), [a, b, c])
    assert.equal(localStorage.getItem(orderKey), null)
    down(c, 236)
    move(20)
    up(20)
    assert.deepEqual(tabs(), [c, a, b])
  })

  it('轻微抖动仍可点击，右键和添加按钮各自独立', () => {
    const { ui, a, b, c, select, context, add } = setup()
    down(a, 36)
    move(38)
    up(38)
    fireEvent.click(a, { detail: 1 })
    fireEvent.click(b)
    assert.equal(select.mock.callCount(), 1)
    assert.equal(select.mock.calls[0].arguments[0], alpha)
    fireEvent.pointerDown(c, {
      ...pointer,
      button: 2,
      buttons: 2,
      clientX: 236,
    })
    move(12)
    assert.equal(fireEvent.contextMenu(c, { button: 2 }), false)
    assert.equal(context.mock.calls[0].arguments[0], gamma)
    fireEvent.click(ui.container.querySelector('.repository-add-tab')!)
    assert.equal(add.mock.callCount(), 1)
    assert.equal(localStorage.getItem(orderKey), null)
  })

  it('Esc、指针取消、失焦和窗口调整都会复原预览并结束拖动', () => {
    const { a, b, c, tabs } = setup()
    const reveal = mock.fn()
    b.scrollIntoView = reveal
    for (const cancel of [
      () => fireEvent.keyDown(window, { key: 'Escape' }),
      () => fireEvent.pointerCancel(document.body, pointer),
      () => fireEvent.blur(window),
      () => fireEvent.resize(window),
    ]) {
      down(c, 236)
      move(36)
      assert.ok(c.classList.contains('dragging'))
      cancel()
      assert.ok(
        tabs().every(
          t => !t.style.transform && !t.classList.contains('dragging')
        )
      )
      up(36)
      assert.deepEqual(tabs(), [a, b, c])
      assert.equal(localStorage.getItem(orderKey), null)
    }
    assert.equal(reveal.mock.callCount(), 1)
  })

  it('切换焦点和键盘排序不会切换仓库，移动后保留焦点', () => {
    const { a, b, c, tabs, select } = setup()
    b.focus()
    fireEvent.keyDown(b, { key: 'End' })
    assert.equal(document.activeElement, c)
    fireEvent.keyDown(c, { key: 'ArrowRight' })
    assert.equal(document.activeElement, a)
    const shiftLeft = { key: 'ArrowLeft', ctrlKey: true, shiftKey: true }
    fireEvent.keyDown(a, shiftLeft)
    assert.equal(localStorage.getItem(orderKey), null)
    fireEvent.keyDown(b, shiftLeft)
    assert.deepEqual(tabs(), [b, a, c])
    assert.equal(document.activeElement, b)
    assert.equal(select.mock.callCount(), 0)
    assert.equal(localStorage.getItem(orderKey), '["2","1","3"]')
  })

  it('重新挂载时恢复顺序，重名仓库按路径区分，并处理新增、改名和删除', () => {
    const first = setup()
    down(first.c, 236)
    move(12)
    up(12)
    first.ui.unmount()
    const { names, refresh } = setup()
    assert.deepEqual(names(), ['gamma', 'alpha', 'long beta name'])
    const another = new Repository('/four/alpha', 4, null, false)
    refresh([another, beta, alpha, gamma])
    assert.deepEqual(names(), [
      'gamma',
      'one/alpha',
      'long beta name',
      'four/alpha',
    ])
    const renamed = new Repository('/new/delta', 3, null, false)
    refresh([another, alpha, renamed])
    assert.deepEqual(names(), ['delta', 'one/alpha', 'four/alpha'])
  })

  it('克隆完成后保留标签位置，拖动中移除仓库会取消排序', () => {
    const clone = new CloningRepository(
      '/local/project',
      'https://example.com/project.git'
    )
    const { c, refresh, names, tabs } = setup([alpha, beta, clone])
    down(c, 236)
    move(12)
    up(12)
    const completed = new Repository(clone.path, 4, null, false)
    refresh([alpha, beta, completed])
    assert.deepEqual(names(), ['project', 'alpha', 'long beta name'])
    const previous = localStorage.getItem(orderKey)
    down(tabs()[1], 36)
    move(237)
    refresh([alpha, beta])
    up(237)
    assert.deepEqual(names(), ['alpha', 'long beta name'])
    assert.equal(localStorage.getItem(orderKey), previous)
  })

  it('边缘自动滚动时保持标签可见，取消后还原滚动位置并停止后续帧', t => {
    const { a, scroller } = setup()
    Object.defineProperties(scroller, {
      scrollWidth: { value: 268 },
      clientWidth: { value: 180 },
    })
    scroller.getBoundingClientRect = () => new window.DOMRect(0, 0, 180, 30)
    let frame: FrameRequestCallback
    const cancel = t.mock.method(globalThis, 'cancelAnimationFrame', () => {})
    t.mock.method(
      globalThis,
      'requestAnimationFrame',
      (fn: FrameRequestCallback) => {
        frame = fn
        return 42
      }
    )
    down(a, 36)
    move(179)
    frame(100)
    assert.ok(scroller.scrollLeft > 0)
    const dx = parseFloat(a.style.transform.slice('translateX('.length))
    const right = a.getBoundingClientRect().right + dx - scroller.scrollLeft
    assert.ok(Math.abs(right - scroller.clientWidth) < 0.01)
    fireEvent.keyDown(window, { key: 'Escape' })
    assert.equal(scroller.scrollLeft, 0)
    assert.equal(cancel.mock.calls.at(-1)?.arguments[0], 42)
    assert.equal(a.style.transform, '')
  })

  it('拖动期间滚轮移动标签栏，标签仍在鼠标下方，松手按新的位置排序', () => {
    const { a, b, c, scroller, tabs } = setup()
    Object.defineProperties(scroller, {
      scrollWidth: { value: 268 },
      clientWidth: { value: 180 },
    })
    scroller.getBoundingClientRect = () => new window.DOMRect(0, 0, 180, 30)
    down(a, 36)
    move(90)
    assert.equal(b.style.transform, '')
    fireEvent.wheel(scroller, { deltaY: 50 })
    fireEvent.wheel(scroller, { deltaY: 50, ctrlKey: true })
    fireEvent.scroll(scroller)
    assert.equal(scroller.scrollLeft, 50)
    assert.equal(a.style.transform, 'translateX(104px)')
    assert.ok(b.style.transform)
    up(90)
    assert.deepEqual(tabs(), [b, a, c])
  })
})

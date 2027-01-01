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
  scroller.style.overflowX = 'auto'
  Object.defineProperties(scroller, {
    scrollWidth: { value: 268 },
    clientWidth: { get: () => scroller.getBoundingClientRect().width },
  })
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
const drag = (element: Element, from: number, to: number) => {
  down(element, from)
  move(to)
}
const escape = () =>
  fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' })

describe('仓库标签排序', () => {
  afterEach(() => localStorage.removeItem(orderKey))

  it('悬浮提示始终显示正斜杠路径', () => {
    const repo = new Repository('C:\\work/alpha', 4, null, false)
    const { a } = setup([repo, beta, gamma])
    assert.equal(a.title, 'C:/work/alpha')
  })

  it('每个仓库标签后都有独立的 div 分隔线，排序后保留选中状态', () => {
    const { a, b, c, strip, refresh } = setup()
    const checkDividers = (...tabs: Element[]) => {
      const dividers = strip.querySelectorAll<HTMLDivElement>(
        ':scope > div.repository-tab-divider'
      )
      assert.equal(dividers.length, tabs.length)
      for (const divider of dividers) {
        assert.equal(divider.style.height, '1em')
        assert.equal(divider.style.alignSelf, 'center')
        assert.doesNotMatch(divider.style.cssText, /margin/)
      }
      assert.deepEqual(
        [...strip.children],
        tabs.flatMap((tab, i) => [tab, dividers[i]])
      )
    }
    assert.equal(strip.style.gap, '')
    checkDividers(a, b, c)
    assert.ok(b.classList.contains('selected'))
    fireEvent.keyDown(b, { key: 'ArrowLeft', ctrlKey: true, shiftKey: true })
    checkDividers(b, a, c)
    assert.ok(b.classList.contains('selected'))
    refresh([beta])
    checkDividers(b)
    refresh([])
    checkDividers()
  })

  it('拖动标签文字跨过多个标签，预览期间不改顺序，松手后保留当前仓库', () => {
    const { a, b, c, tabs, refresh, select } = setup()
    drag(a.querySelector('.repository-tab-name')!, 36, 236)
    assert.deepEqual(tabs(), [a, b, c])
    assert.ok(a.classList.contains('dragging'))
    assert.equal(a.style.borderWidth, '0px')
    const divider = a.nextElementSibling as HTMLDivElement
    assert.equal(divider.style.visibility, 'hidden')
    assert.equal(b.style.transform, 'translateX(-72px)')
    assert.equal(c.style.transform, 'translateX(-72px)')
    assert.equal(localStorage.getItem(orderKey), null)
    refresh([...repos])
    up(236)
    fireEvent.click(a, { detail: 1 })
    assert.deepEqual(tabs(), [b, c, a])
    assert.equal(divider.style.visibility, '')
    assert.equal(localStorage.getItem(orderKey), '["2","3","1"]')
    assert.equal(select.mock.callCount(), 0)
    assert.equal(document.activeElement, a)
    assert.ok(b.classList.contains('selected'))
    assert.ok(a.querySelector('.repository-tab-modified'))
    assert.ok(
      tabs().every(t => !t.style.transform && !t.classList.contains('dragging'))
    )
    down(c, 164)
    up(164)
    fireEvent.click(c, { detail: 1 })
    assert.equal(select.mock.calls[0].arguments[0], gamma)
  })

  it('拖动项跟随指针，其他标签平滑让位，取消后拖动项也有归位过渡', () => {
    const { a, b, c } = setup()
    drag(a, 36, 236)
    assert.equal(a.style.transition, 'none')
    assert.match(b.style.transition, /^transform [1-9]\d*ms /)
    assert.equal(c.style.transition, b.style.transition)
    escape()
    assert.match(a.style.transition, /^transform [1-9]\d*ms /)
    assert.equal(a.style.transform, '')
  })

  it('快速松手时标签和分隔线一起归位，再次按下时中断动画', t => {
    const { a, b, c, tabs } = setup()
    const cancel = mock.fn()
    const slide = mock.fn((_frames: Keyframe[]) => ({ cancel }))
    // jsdom 没有 Web Animations API，分隔线在排序后才会挂载。
    Object.assign(HTMLElement.prototype, { animate: slide })
    t.after(() => {
      Reflect.deleteProperty(HTMLElement.prototype, 'animate')
    })
    drag(a, 36, 212)
    // jsdom 不计算布局，模拟指针带动标签移动 176px，排序后落在 196px。
    a.getBoundingClientRect = () =>
      new window.DOMRect(tabs()[0] === a ? 176 : 196, 0, 72, 30)
    up(212)
    assert.deepEqual(tabs(), [b, c, a])
    assert.deepEqual(
      slide.mock.calls.map(call => call.this),
      [a, a.nextElementSibling]
    )
    for (const call of slide.mock.calls) {
      assert.deepEqual(call.arguments[0], [
        { transform: 'translateX(-20px)' },
        { transform: 'none' },
      ])
    }
    down(a, 220)
    assert.equal(cancel.mock.callCount(), 2)
    up(220)
  })

  it('反向移动时收回旧的预览，拖回原位不会保存', () => {
    const { a, b, c, tabs } = setup()
    drag(b, 138, 262)
    assert.equal(c.style.transform, 'translateX(-132px)')
    move(12)
    assert.equal(c.style.transform, '')
    assert.equal(a.style.transform, 'translateX(132px)')
    move(138)
    up(138)
    assert.deepEqual(tabs(), [a, b, c])
    assert.equal(localStorage.getItem(orderKey), null)
    drag(c, 236, 20)
    up(20)
    assert.deepEqual(tabs(), [c, a, b])
  })

  it('选中标签拖动时隐藏底边，松手或取消后恢复', () => {
    const { b } = setup()
    const { borderWidth, borderBottomColor } = b.style
    for (const finish of [escape, () => up(262)]) {
      drag(b, 138, 262)
      assert.equal(b.style.borderWidth, '0px')
      assert.equal(b.style.borderBottomColor, 'transparent')
      finish()
      assert.equal(b.style.borderWidth, borderWidth)
      assert.equal(b.style.borderBottomColor, borderBottomColor)
    }
  })

  it('长标签拖到边界时可移到窄标签之后，标签宽度保持不变', () => {
    const { a, b, c, tabs } = setup()
    b.getBoundingClientRect = () => new window.DOMRect(72, 0, 164, 30)
    c.getBoundingClientRect = () => new window.DOMRect(236, 0, 32, 30)
    drag(b, 154, 267)
    assert.equal(b.style.transform, 'translateX(32px)')
    assert.equal(c.style.transform, 'translateX(-164px)')
    up(267)
    assert.deepEqual(tabs(), [a, c, b])
  })

  it('轻微抖动仍可点击，右键和添加按钮各自独立', async () => {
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
    const addButton = ui.container.querySelector('.repository-add-tab')!
    assert.equal(addButton.getAttribute('title'), null)
    fireEvent.click(addButton)
    assert.equal(add.mock.callCount(), 0)
    const create = await ui.findByRole('button', { name: /^新建仓库/ })
    assert.ok(create.textContent.includes(__DARWIN__ ? '⌘N' : 'Ctrl+N'))
    fireEvent.click(create)
    assert.equal(add.mock.callCount(), 1)
    assert.equal(add.mock.calls[0].arguments[0], 'create')
    assert.equal(localStorage.getItem(orderKey), null)
  })

  it('仅主指针可排序，其他指针松开不会提前结束拖动', () => {
    const { a, b, c, tabs } = setup()
    const secondary = { ...pointer, pointerId: 2, isPrimary: false }
    fireEvent.pointerDown(a, { ...secondary, clientX: 36 })
    fireEvent.pointerMove(document.body, { ...secondary, clientX: 236 })
    assert.ok(!a.classList.contains('dragging'))
    drag(a, 36, 236)
    fireEvent.pointerUp(document.body, {
      ...secondary,
      buttons: 0,
      clientX: 36,
    })
    assert.ok(a.classList.contains('dragging'))
    assert.equal(localStorage.getItem(orderKey), null)
    up(236)
    assert.deepEqual(tabs(), [b, c, a])
  })

  it('Esc、指针取消、失焦和窗口调整都会复原预览并结束拖动', () => {
    const { a, b, c, tabs } = setup()
    const reveal = mock.fn()
    b.scrollIntoView = reveal
    for (const cancel of [
      escape,
      () => fireEvent.pointerCancel(document.body, pointer),
      () => fireEvent.lostPointerCapture(c, pointer),
      () => fireEvent.blur(window),
      () => fireEvent.resize(window),
    ]) {
      drag(c, 236, 36)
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

  it('按 Esc 后延迟在原标签松手不会切换仓库，下一次点击仍有效', t => {
    t.mock.timers.enable({ apis: ['setTimeout'] })
    const { a, select } = setup()
    drag(a, 36, 236)
    escape()
    t.mock.timers.tick(100)
    move(36)
    up(36)
    fireEvent.click(a, { detail: 1 })
    assert.equal(select.mock.callCount(), 0)
    down(a, 36)
    up(36)
    fireEvent.click(a, { detail: 1 })
    assert.equal(select.mock.callCount(), 1)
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
    drag(first.c, 236, 12)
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
    drag(c, 236, 12)
    up(12)
    const completed = new Repository(clone.path, 4, null, false)
    refresh([alpha, beta, completed])
    assert.deepEqual(names(), ['project', 'alpha', 'long beta name'])
    const previous = localStorage.getItem(orderKey)
    drag(tabs()[1], 36, 237)
    refresh([alpha, beta])
    up(237)
    assert.deepEqual(names(), ['alpha', 'long beta name'])
    assert.equal(localStorage.getItem(orderKey), previous)
  })

  it('边缘自动滚动时保持标签可见，取消后还原滚动位置并停止滚动', t => {
    t.mock.timers.enable({ apis: ['setInterval'] })
    const { a, scroller } = setup()
    scroller.getBoundingClientRect = () => new window.DOMRect(0, 0, 180, 30)
    scroller.scrollBy = (x: number | ScrollToOptions) => {
      scroller.scrollLeft += typeof x === 'number' ? x : (x.left ?? 0)
    }
    drag(a, 36, 179)
    t.mock.timers.tick(20)
    fireEvent.scroll(scroller)
    assert.ok(scroller.scrollLeft > 0)
    const dx = parseFloat(a.style.transform.slice('translateX('.length))
    const right = a.getBoundingClientRect().right + dx - scroller.scrollLeft
    assert.ok(Math.abs(right - scroller.clientWidth) < 0.01)
    escape()
    t.mock.timers.tick(100)
    assert.equal(scroller.scrollLeft, 0)
    assert.equal(a.style.transform, '')
  })

  it('拖动期间滚轮移动标签栏，标签仍在鼠标下方，松手按新的位置排序', () => {
    const { a, b, c, scroller, tabs } = setup()
    scroller.getBoundingClientRect = () => new window.DOMRect(0, 0, 180, 30)
    drag(a, 36, 90)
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

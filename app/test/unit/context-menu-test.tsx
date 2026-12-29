import assert from 'node:assert/strict'
import { describe, it, mock } from 'node:test'
import '../helpers/ui/setup'
import { act, fireEvent, render, screen } from '@testing-library/react'
import {
  getContextMenu,
  showContextualMenu,
  type IMenuItem,
} from '../../src/lib/menu-item'
import { ContextMenuHost } from '../../src/ui/lib/context-menu-host'
import { showEditMenu } from '../../src/ui/lib/edit-menu'
import {
  AutocompletingInput,
  AutocompletingTextArea,
} from '../../src/ui/autocompletion/autocompletion-provider'

function key(key: string) {
  fireEvent.keyDown(document.activeElement ?? document.body, { key })
}

function open(
  items: ReadonlyArray<IMenuItem>,
  update?: Promise<ReadonlyArray<IMenuItem>>
) {
  let dismissed: Promise<void>
  act(() => {
    dismissed = showContextualMenu(
      items,
      {
        clientX: 86,
        clientY: 54,
        target: document.body,
      },
      update
    )
  })
  return dismissed
}

const panels = () =>
  document.querySelectorAll<HTMLElement>('.context-menu-panel')
const highlighted = () =>
  Array.from(
    document.querySelectorAll('.context-menu-item.active .context-menu-label'),
    el => el.textContent
  )

describe('自绘右键菜单', () => {
  it('在右键位置显示，禁用项不能执行，点击只执行一次并关闭', async () => {
    render(<ContextMenuHost />)
    const action = mock.fn(() => assert.equal(getContextMenu(), null))
    const dismissed = open([
      { label: '只读', enabled: false, action },
      { type: 'separator' },
      { label: '已选', type: 'checkbox', checked: true, action },
    ])
    const [panel] = panels()
    assert.equal(panel.style.left, '86px')
    assert.equal(panel.style.top, '54px')
    assert.equal(panel.querySelectorAll('.context-menu-separator').length, 1)
    assert.ok(screen.getByRole('menuitemcheckbox').querySelector('svg'))
    fireEvent.click(screen.getByText('只读'))
    assert.equal(action.mock.callCount(), 0)
    assert.equal(panels().length, 1)
    fireEvent.click(screen.getByText('已选'))
    await dismissed
    assert.equal(action.mock.callCount(), 1)
    assert.equal(panels().length, 0)
  })

  it('方向键环绕并跳过不可用项，左右键进出子菜单，回车执行子命令', async () => {
    render(<ContextMenuHost />)
    const action = mock.fn()
    const dismissed = open([
      { label: '不可用', enabled: false },
      { label: '第一项' },
      { type: 'separator' },
      {
        label: '更多',
        submenu: [
          { label: '灰色', enabled: false },
          { label: '打开', action },
        ],
      },
    ])
    assert.equal(screen.queryByText('打开'), null)
    key('ArrowDown')
    assert.deepEqual(highlighted(), ['第一项'])
    key('ArrowUp')
    assert.deepEqual(highlighted(), ['更多'])
    key('ArrowRight')
    assert.deepEqual(highlighted(), ['更多', '打开'])
    key('ArrowLeft')
    assert.equal(panels().length, 1)
    key('Home')
    assert.deepEqual(highlighted(), ['第一项'])
    key('End')
    key('Enter')
    key('Escape')
    assert.equal(panels().length, 1)
    key('ArrowRight')
    key('Enter')
    await dismissed
    assert.equal(action.mock.callCount(), 1)
    assert.equal(panels().length, 0)
  })

  it('鼠标悬停立即展开，移入子菜单后仍能点选', async () => {
    render(<ContextMenuHost />)
    const action = mock.fn()
    const dismissed = open([
      { label: '目录', submenu: [{ label: '/src', action }] },
    ])
    fireEvent.pointerOver(screen.getByText('目录'))
    assert.equal(panels().length, 2)
    fireEvent.pointerOver(screen.getByText('/src'))
    assert.deepEqual(highlighted(), ['目录', '/src'])
    fireEvent.click(screen.getByText('/src'))
    await dismissed
    assert.equal(action.mock.callCount(), 1)
  })

  it('斜向子菜单移动时穿过相邻菜单项不会误关，反向移动时立即切换', () => {
    render(<ContextMenuHost />)
    open([
      {
        label: '忽略文件夹',
        submenu: [{ label: '/app/src' }, { label: '/app' }],
      },
      { label: '忽略扩展名' },
    ])
    const move = (text: string, clientX: number, clientY: number) => {
      fireEvent(
        screen.getByText(text),
        new window.MouseEvent('pointerover', {
          bubbles: true,
          clientX,
          clientY,
        })
      )
    }
    move('忽略文件夹', 170, 78)
    panels()[1].getBoundingClientRect = () =>
      new window.DOMRect(250, 55, 160, 70)
    move('忽略扩展名', 220, 99)
    assert.equal(panels().length, 2)
    move('忽略扩展名', 200, 102)
    assert.equal(panels().length, 1)
    assert.deepEqual(highlighted(), ['忽略扩展名'])
  })

  it('右下角向上和向左展开，子菜单空间不够时翻到左侧', () => {
    render(<ContextMenuHost />)
    const { innerWidth, innerHeight } = window
    const trigger = document.createElement('button')
    trigger.getBoundingClientRect = () =>
      new window.DOMRect(innerWidth - 47, innerHeight - 35, 40, 30)
    const original = HTMLElement.prototype.getBoundingClientRect
    const bounds = mock.method(
      HTMLElement.prototype,
      'getBoundingClientRect',
      function (this: HTMLElement) {
        if (this.classList.contains('context-menu-panel')) {
          return new window.DOMRect(
            parseFloat(this.style.left) || 0,
            parseFloat(this.style.top) || 0,
            170,
            120
          )
        }
        return original.call(this)
      }
    )
    try {
      act(() => {
        showContextualMenu(
          [{ label: '更多', submenu: [{ label: '命令' }] }],
          trigger
        )
      })
      const parent = panels()[0]
      assert.equal(parent.style.left, innerWidth - 177 + 'px')
      assert.equal(parent.style.top, innerHeight - 155 + 'px')
      fireEvent.pointerOver(screen.getByText('更多'))
      assert.equal(panels()[1].style.left, innerWidth - 347 + 'px')
    } finally {
      bounds.mock.restore()
    }
  })

  it('切换菜单时结束上一次调用，并丢弃迟到的数据', async () => {
    render(<ContextMenuHost />)
    let complete: (items: IMenuItem[]) => void
    const update = new Promise<IMenuItem[]>(resolve => {
      complete = resolve
    })
    const first = open([{ label: '旧文件' }], update)
    const next = open([{ label: '新文件' }])
    await first
    await act(async () => complete([{ label: '旧文件的磁盘状态' }]))
    assert.equal(panels().length, 1)
    assert.equal(panels()[0].textContent, '新文件')
    key('Escape')
    await next
    assert.equal(getContextMenu(), null)
  })

  it('更新当前菜单时保留键盘选项，关闭后不能再执行', async () => {
    render(<ContextMenuHost />)
    const action = mock.fn()
    const item = { label: '复制', action }
    const dismissed = open(
      [item],
      Promise.resolve([item, { label: '显示文件位置' }])
    )
    key('ArrowDown')
    await act(async () => {})
    assert.ok(screen.getByText('显示文件位置'))
    assert.deepEqual(highlighted(), ['复制'])
    key('Enter')
    await dismissed
    key('Enter')
    assert.equal(action.mock.callCount(), 1)
  })

  it('内部滚动不关闭菜单，外部点击、滚轮、失焦或窗口变化都能关闭', async () => {
    render(<ContextMenuHost />)
    const action = mock.fn()
    for (const dismiss of [
      () => fireEvent.pointerDown(document.body),
      () => fireEvent.wheel(document.body),
      () => fireEvent.blur(window),
      () => fireEvent.resize(window),
      () => key('Tab'),
    ]) {
      const dismissed = open([{ label: '命令', action }])
      fireEvent.scroll(panels()[0])
      fireEvent.wheel(panels()[0])
      fireEvent.scroll(document.createElement('div'))
      assert.equal(panels().length, 1)
      dismiss()
      assert.equal(panels().length, 0)
      await dismissed
    }
    assert.equal(action.mock.callCount(), 0)
  })

  it('提交摘要和说明禁用拼写检查，右键只显示编辑命令', () => {
    const { container } = render(
      <>
        <ContextMenuHost />
        <AutocompletingInput autocompletionProviders={[]} />
        <AutocompletingTextArea autocompletionProviders={[]} />
      </>
    )
    const fields = container.querySelectorAll('input, textarea')
    assert.equal(fields.length, 2)
    for (const field of fields) {
      assert.equal(field.getAttribute('spellcheck'), 'false')
      assert.equal(fireEvent.contextMenu(field), false)
      assert.equal(screen.queryByText(/拼写|词典/), null)
      fireEvent.click(screen.getByText('粘贴'))
      assert.equal(getContextMenu(), null)
      assert.equal(document.activeElement, field)
    }
  })

  it('编辑菜单保留焦点和选区，拦截父级菜单，限制只读及密码框操作', () => {
    const outside = mock.fn()
    const ui = render(
      <>
        <ContextMenuHost />
        <section onContextMenu={outside}>
          <input defaultValue="abcde" readOnly onContextMenu={showEditMenu} />
        </section>
        <input defaultValue="secret" type="password" />
      </>
    )
    const [readonly, password] = ui.container.querySelectorAll('input')
    readonly.focus()
    readonly.setSelectionRange(1, 4)
    fireEvent.contextMenu(readonly, { clientX: 10, clientY: 20 })
    assert.equal(outside.mock.callCount(), 0)
    const button = (name: string) => screen.getByText(name).closest('button')!
    assert.equal(button('复制').disabled, false)
    for (const name of ['剪切', '粘贴', '删除']) {
      assert.ok(button(name).disabled)
    }
    assert.equal(fireEvent.mouseDown(button('复制')), false)
    key('Escape')
    assert.equal(document.activeElement, readonly)
    assert.deepEqual([readonly.selectionStart, readonly.selectionEnd], [1, 4])
    password.focus()
    password.select()
    fireEvent.contextMenu(password)
    assert.equal(button('复制').disabled, true)
    assert.equal(button('剪切').disabled, true)
    assert.equal(button('粘贴').disabled, false)
  })
})

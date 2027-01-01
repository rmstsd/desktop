import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { useState } from 'react'
import '../helpers/ui/setup'
import { fireEvent, render } from '@testing-library/react'
import { FoldoutType, type AppMenuFoldout } from '../../src/lib/app-state'
import { AppMenu, type ISubmenuItem } from '../../src/models/app-menu'
import { AppMenuBar } from '../../src/ui/app-menu/app-menu-bar'
import type { Dispatcher } from '../../src/ui/dispatcher'
import { desktopToken as token } from '../../src/ui/lib/antd-theme'
import { getTitleBarHeight } from '../../src/ui/window/title-bar'

function submenu(label: string, action: string): ISubmenuItem {
  return {
    type: 'submenuItem',
    id: label,
    label,
    enabled: true,
    visible: true,
    accessKey: null,
    menu: {
      type: 'menu',
      id: label,
      items: [
        {
          type: 'menuItem',
          id: action,
          label: action,
          enabled: true,
          visible: true,
          accelerator: null,
          accessKey: null,
        },
      ],
    },
  }
}

function MenuBar({ keyboard = false }) {
  const [menu, setAppMenuState] = useState(() =>
    AppMenu.fromMenu({
      type: 'menu',
      items: [submenu('文件', '新建仓库'), submenu('编辑', '撤销')],
    })
  )
  const [foldoutState, showFoldout] = useState<AppMenuFoldout | null>(
    keyboard
      ? { type: FoldoutType.AppMenu, enableAccessKeyNavigation: true }
      : null
  )
  const dispatcher = { setAppMenuState, showFoldout } as unknown as Dispatcher
  return (
    <AppMenuBar
      appMenu={menu.openMenus}
      dispatcher={dispatcher}
      foldoutState={foldoutState}
      highlightAppMenuAccessKeys={keyboard}
    />
  )
}

describe('应用菜单栏', () => {
  it('仅在开发环境下紧跟菜单栏显示标识', t => {
    const original = { __DEV__ }
    t.after(() => {
      Object.assign(globalThis, original)
    })
    Object.assign(globalThis, { __DEV__: true })
    const ui = render(<MenuBar />)
    const menu = ui.getByRole('menubar')
    assert.equal(menu.nextElementSibling, ui.getByText('开发环境'))

    Object.assign(globalThis, { __DEV__: false })
    ui.rerender(<MenuBar />)
    assert.equal(ui.queryByText('开发环境'), null)
    assert.equal(menu.nextElementSibling, null)
  })

  it('顶级按钮紧凑显示，悬停切换时只打开一个菜单', () => {
    const ui = render(<MenuBar />)
    const [file, edit] = ui.getAllByRole('menuitem')
    assert.equal(file.textContent, '文件')
    assert.equal(edit.textContent, '编辑')
    assert.equal(file.style.height, token.controlHeightSM + 'px')
    assert.equal(file.style.paddingInline, token.paddingSM / 2 + 'px')
    if (__WIN32__) {
      assert.ok(getTitleBarHeight() < getTitleBarHeight(true))
      assert.ok(getTitleBarHeight() > token.controlHeightSM)
    }
    fireEvent.click(file, { detail: 1 })
    assert.ok(ui.getByText('新建仓库'))
    const expectedColor = document.createElement('span')
    expectedColor.style.color = token.colorText
    assert.equal(
      ui.container.querySelector<HTMLElement>('.application-menu-foldout')
        ?.style.color,
      expectedColor.style.color
    )
    fireEvent.mouseEnter(edit)
    assert.equal(ui.queryByText('新建仓库'), null)
    assert.ok(ui.getByText('撤销'))
    fireEvent.click(edit, { detail: 1 })
    assert.equal(ui.queryByRole('menu'), null)
  })

  it('没有全屏遮罩，点击外部时关闭菜单并响应首次点击', t => {
    const click = t.mock.fn()
    const ui = render(
      <>
        <MenuBar />
        <button onClick={click}>工作区</button>
      </>
    )
    fireEvent.click(ui.getByText('文件'))
    assert.equal(ui.container.querySelector('.app-menu-popup .overlay'), null)
    fireEvent.pointerDown(ui.getByText('新建仓库'))
    assert.ok(ui.getByRole('menu'))
    const outside = ui.getByText('工作区')
    assert.ok(fireEvent.pointerDown(outside))
    assert.equal(ui.queryByRole('menu'), null)
    fireEvent.click(outside)
    assert.equal(click.mock.callCount(), 1)
  })

  it('键盘可打开、切换和关闭菜单，Esc 后焦点回到顶级按钮', () => {
    const ui = render(<MenuBar keyboard />)
    const [file, edit] = ui.getAllByRole('menuitem')
    assert.equal(document.activeElement, file)
    fireEvent.keyDown(file, { key: 'ArrowDown' })
    assert.ok(ui.getByText('新建仓库'))
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    assert.ok(ui.getByText('撤销'))
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
    assert.equal(ui.queryByRole('menu'), null)
    assert.equal(document.activeElement, edit)
  })
})

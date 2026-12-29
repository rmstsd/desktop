import assert from 'node:assert/strict'
import { beforeEach, describe, it, mock, type TestContext } from 'node:test'
import '../helpers/ui/setup'
import { fireEvent, render, waitFor } from '@testing-library/react'
import { Button, ConfigProvider } from 'antd'
import { desktopConfigProviderProps } from '../../src/ui/lib/antd-theme'
import { DialogStackContext, ModalHost } from '../../src/ui/window/modal-host'

function setup(dismissDisabled = false) {
  const onDismissed = mock.fn()
  const dialog = (isTopMost: boolean) => (
    <ConfigProvider {...desktopConfigProviderProps}>
      <DialogStackContext.Provider value={{ isTopMost }}>
        <ModalHost onDismissed={onDismissed} dismissDisabled={dismissDisabled}>
          {({ dismiss }) => (
            <form onReset={dismiss}>
              <Button onClick={dismiss}>关闭</Button>
              <Button htmlType="reset">取消</Button>
            </form>
          )}
        </ModalHost>
      </DialogStackContext.Provider>
    </ConfigProvider>
  )
  const ui = render(dialog(true))
  const shortcut = () =>
    fireEvent.keyDown(document, {
      key: 'w',
      ctrlKey: !__DARWIN__,
      metaKey: __DARWIN__,
    })
  return { ui, dialog, onDismissed, shortcut }
}

describe('ModalHost', () => {
  beforeEach((t: TestContext) => {
    // jsdom cannot measure the pseudo-element for the modal scrollbar.
    const getStyle = window.getComputedStyle.bind(window)
    t.mock.method(globalThis, 'getComputedStyle', (element: Element) =>
      getStyle(element)
    )
  })

  for (const name of ['关闭', '取消']) {
    it(`弹窗打开后可立即点击“${name}”`, () => {
      const { ui, onDismissed } = setup()
      fireEvent.click(ui.getByText(name))
      assert.equal(onDismissed.mock.callCount(), 1)
    })
  }

  it('Ctrl+W 或 Cmd+W 只关闭当前顶层弹窗', () => {
    const { ui, dialog, onDismissed, shortcut } = setup()
    assert.equal(shortcut(), false)
    assert.equal(onDismissed.mock.callCount(), 1)
    ui.rerender(dialog(false))
    assert.equal(shortcut(), true)
    assert.equal(onDismissed.mock.callCount(), 1)
  })

  it('窗口刚获得焦点也允许按 Esc 关闭弹窗', () => {
    const { onDismissed } = setup()
    fireEvent.focus(window)
    fireEvent.keyDown(document, { key: 'Escape' })
    assert.equal(onDismissed.mock.callCount(), 1)
  })

  it('禁止关闭时拦截按钮和快捷键', () => {
    const { ui, onDismissed, shortcut } = setup(true)
    fireEvent.click(ui.getByText('关闭'))
    fireEvent.click(ui.getByText('取消'))
    shortcut()
    fireEvent.keyDown(document, { key: 'Escape' })
    assert.equal(onDismissed.mock.callCount(), 0)
  })

  it('窗口获得焦点后只忽略第一次遮罩点击', () => {
    const { onDismissed } = setup()
    const mask = document.querySelector('.ant-modal-wrap')
    assert.ok(mask)
    fireEvent.focus(window)
    fireEvent.mouseDown(mask)
    fireEvent.click(mask)
    assert.equal(onDismissed.mock.callCount(), 0)
    fireEvent.mouseDown(mask)
    fireEvent.click(mask)
    assert.equal(onDismissed.mock.callCount(), 1)
  })

  it('弹窗显示并恢复焦点后通知已就绪', async t => {
    const events: string[] = []
    const observe = (event: Event) => events.push(event.type)
    for (const name of ['dialog-show', 'dialog-appeared']) {
      document.addEventListener(name, observe)
      t.after(() => document.removeEventListener(name, observe))
    }
    const { ui } = setup()
    await waitFor(() =>
      assert.deepEqual(events, ['dialog-show', 'dialog-appeared'])
    )
    assert.ok(ui.getByText('关闭').closest('button') === document.activeElement)
  })
})

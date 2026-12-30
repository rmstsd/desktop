import assert from 'node:assert/strict'
import { describe, it, type TestContext } from 'node:test'
import '../helpers/ui/setup'
import { act, fireEvent, render } from '@testing-library/react'
import { Resizable } from '../../src/ui/resizable'

const pointer = { pointerId: 7, isPrimary: true, button: 0, clientX: 100 }

function setup(t: TestContext) {
  const onResize = t.mock.fn()
  const ui = render(
    <Resizable
      description="分支侧栏"
      width={250}
      minimumWidth={150}
      maximumWidth={400}
      onResize={onResize}
      onReset={t.mock.fn()}
    />
  )
  const handle = ui.getByRole('button')
  const panel = handle.parentElement

  // jsdom 没有实现指针捕获，只在当前手柄上模拟。
  const captured = new Set<number>()
  handle.setPointerCapture = id => captured.add(id)
  handle.hasPointerCapture = id => captured.has(id)
  handle.releasePointerCapture = id => captured.delete(id)

  let frame: FrameRequestCallback
  t.mock.method(
    window,
    'requestAnimationFrame',
    (callback: FrameRequestCallback) => {
      frame = callback
      return 1
    }
  )
  const cancelFrame = t.mock.method(window, 'cancelAnimationFrame', () => {})
  const preview = (clientX: number) => {
    fireEvent.pointerMove(handle, { ...pointer, clientX })
    act(() => frame(0))
  }
  return { handle, panel, onResize, preview, cancelFrame }
}

describe('分栏拖动', () => {
  it('拖动时仅预览，按主指针松开的位置提交一次', t => {
    const { handle, panel, onResize, preview, cancelFrame } = setup(t)
    fireEvent.pointerDown(handle, pointer)
    assert.ok(handle.hasPointerCapture(pointer.pointerId))
    fireEvent.pointerUp(handle, { pointerId: 8, clientX: 0 })
    preview(120)
    assert.equal(panel.style.width, '270px')
    assert.equal(onResize.mock.callCount(), 0)

    fireEvent.pointerMove(handle, { ...pointer, clientX: 130 })
    fireEvent.pointerUp(handle, { ...pointer, clientX: 140 })
    fireEvent.lostPointerCapture(handle, pointer)
    assert.equal(cancelFrame.mock.callCount(), 1)
    assert.equal(panel.style.width, '290px')
    assert.equal(onResize.mock.callCount(), 1)
    assert.deepEqual(onResize.mock.calls[0].arguments, [290])
    assert.ok(!handle.hasPointerCapture(pointer.pointerId))
  })

  it('预览和提交都受最小、最大宽度限制', t => {
    const { handle, panel, onResize, preview } = setup(t)
    fireEvent.pointerDown(handle, pointer)
    preview(-50)
    assert.equal(panel.style.width, '150px')
    preview(300)
    assert.equal(panel.style.width, '400px')
    fireEvent.pointerUp(handle, { ...pointer, clientX: 300 })
    assert.deepEqual(onResize.mock.calls[0].arguments, [400])
  })

  it('丢失捕获、指针取消或窗口失焦时恢复原宽度并结束拖动', t => {
    const { handle, panel, onResize, preview } = setup(t)
    for (const cancel of [
      () => {
        handle.releasePointerCapture(pointer.pointerId)
        fireEvent.lostPointerCapture(handle, pointer)
      },
      () => fireEvent.pointerCancel(handle, pointer),
      () => fireEvent.blur(window),
    ]) {
      fireEvent.pointerDown(handle, pointer)
      preview(120)
      assert.ok(document.querySelector('.resize-cursor-overlay'))
      cancel()
      fireEvent.pointerUp(handle, { ...pointer, clientX: 120 })
      assert.equal(panel.style.width, '250px')
      assert.equal(document.querySelector('.resize-cursor-overlay'), null)
      assert.ok(!handle.hasPointerCapture(pointer.pointerId))
      assert.equal(onResize.mock.callCount(), 0)
    }
  })
})

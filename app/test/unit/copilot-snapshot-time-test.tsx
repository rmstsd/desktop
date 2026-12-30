import assert from 'node:assert/strict'
import { it } from 'node:test'
import '../helpers/ui/setup'
import { fireEvent, render } from '@testing-library/react'
import { TestCopilotSnapshotCardDialog } from '../../src/ui/preferences/test-copilot-snapshot-card-dialog'
import { DialogStackContext } from '../../src/ui/window/modal-host'

it('用量卡片预设和输入框使用本地分钟格式，兼容 ISO 时间', async t => {
  const getStyle = window.getComputedStyle.bind(window)
  t.mock.method(globalThis, 'getComputedStyle', (element: Element) =>
    getStyle(element)
  )
  const now = new Date(2026, 11, 30, 14, 3, 59)
  t.mock.method(Date, 'now', () => now.getTime())
  const ui = render(
    <DialogStackContext.Provider value={{ isTopMost: true }}>
      <TestCopilotSnapshotCardDialog accounts={[]} onDismissed={t.mock.fn()} />
    </DialogStackContext.Provider>
  )
  assert.equal(ui.getAllByPlaceholderText('YYYY-MM-DD HH:mm').length, 5)
  fireEvent.click(ui.getByRole('button', { name: '速率限制预设' }))
  const input = await ui.findByDisplayValue('2026-12-30 14:48')
  assert.ok(ui.getByText('（2026-12-30 14:48 重置）'))
  const value = new Date(2027, 0, 1, 0, 5, 31).toISOString()
  fireEvent.change(input, { target: { value } })
  fireEvent.blur(input)
  assert.ok(await ui.findByDisplayValue('2027-01-01 00:05'))
  assert.ok(ui.getByText('（2027-01-01 00:05 重置）'))
})

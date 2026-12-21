import assert from 'node:assert'
import { afterEach, beforeEach, describe, it } from 'node:test'

import { act, fireEvent, render, screen } from '../../helpers/ui/render'
import { captureClipboardWrites } from '../../helpers/ui/electron'
import {
  advanceTimersBy,
  enableTestTimers,
  resetTestTimers,
} from '../../helpers/ui/timers'
import { CopyButton } from '../../../src/ui/copy-button'

describe('CopyButton', () => {
  let clipboardCapture: ReturnType<typeof captureClipboardWrites>

  beforeEach(() => {
    enableTestTimers(['Date', 'setTimeout'], Date.now())
    clipboardCapture = captureClipboardWrites()
  })

  afterEach(() => {
    clipboardCapture.restore()
    resetTestTimers()
  })

  it('copies content and announces the copied state before resetting', async () => {
    render(
      <CopyButton copyContent="refs/heads/main" ariaLabel="Copy branch name" />
    )

    const button = screen.getByRole('button', { name: 'Copy branch name' })

    await act(async () => {
      fireEvent.click(button)
    })

    assert.deepEqual(clipboardCapture.writes, ['refs/heads/main'])

    advanceTimersBy(1000)

    const liveRegion = screen.getByText(/^已复制/, { selector: '.sr-only' })
    assert.ok(liveRegion.textContent?.startsWith('已复制'))

    // Let the button reset, then advance through the live region's debounce.
    advanceTimersBy(1000)
    advanceTimersBy(1000)
    assert.equal(screen.queryByText(/^已复制/, { selector: '.sr-only' }), null)
  })
})

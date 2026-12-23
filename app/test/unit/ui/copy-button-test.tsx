import { Button } from '@heroui/react/button'
import { Tooltip } from '@heroui/react/tooltip'
import { Octicon } from '../../../src/ui/octicons'
import {
  copy as copyIcon,
  check as copiedIcon,
} from '../../../src/ui/octicons/octicons.generated'
import { copyText } from '../../../src/ui/lib/copy-text'
import { controlAttributes } from '../../../src/ui/lib/aria-types'
import assert from 'node:assert'
import { afterEach, beforeEach, describe, it } from 'node:test'

import { act, fireEvent, render, screen } from '../../helpers/ui/render'
import { captureClipboardWrites } from '../../helpers/ui/electron'
import {
  advanceTimersBy,
  enableTestTimers,
  resetTestTimers,
} from '../../helpers/ui/timers'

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
      <Tooltip delay={400}>
        <Button
          variant="ghost"
          className="button-component copy-button"
          onPress={event => copyText(event.target, 'refs/heads/main')}
          {...controlAttributes({ label: 'Copy branch name' })}
        >
          <Octicon symbol={copyIcon} className="copy-icon" height={24} />
          <Octicon symbol={copiedIcon} className="copied-icon" height={24} />
          <span role="status" className="sr-only" />
        </Button>
        <Tooltip.Content>{'Copy branch name'}</Tooltip.Content>
      </Tooltip>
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

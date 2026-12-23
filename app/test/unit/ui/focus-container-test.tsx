import { Surface } from '@heroui/react/surface'
import {
  preserveChildFocus,
  trackFocusWithin,
} from '../../../src/ui/lib/focus-within'

import assert from 'node:assert'
import { it } from 'node:test'

import { fireEvent, render, screen } from '../../helpers/ui/render'

it('cancels deferred focus notifications before children unmount', t => {
  const queued = t.mock.method(globalThis, 'requestAnimationFrame', () => 42)
  const canceled = t.mock.method(globalThis, 'cancelAnimationFrame', () => {})
  let notifications = 0
  const view = render(
    <Surface
      className="focus-container"
      onMouseDown={preserveChildFocus}
      ref={trackFocusWithin(() => notifications++)}
    >
      <button>Focus me</button>
    </Surface>
  )

  fireEvent.focusIn(screen.getByRole('button', { name: 'Focus me' }))
  assert.strictEqual(queued.mock.callCount(), 1)
  view.unmount()
  assert.deepStrictEqual(
    canceled.mock.calls.map(call => call.arguments),
    [[42]]
  )
  assert.strictEqual(notifications, 0)
})

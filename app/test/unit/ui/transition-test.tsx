import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { SuggestedActionGroup } from '../../../src/ui/suggested-actions/suggested-action-group'
import { FullScreenInfo } from '../../../src/ui/window/full-screen-info'
import { ZoomInfo } from '../../../src/ui/window/zoom-info'
import { render } from '../../helpers/ui/render'
import {
  advanceTimersBy,
  enableTestTimers,
  resetTestTimers,
} from '../../helpers/ui/timers'

function action(label: string, enabled = true) {
  return (
    <SuggestedActionGroup transitions="replace" enableTransitions={enabled}>
      <button key={label}>{label}</button>
    </SuggestedActionGroup>
  )
}

describe('UI transitions', () => {
  it('keeps the exiting action separate from the entering action', t => {
    enableTestTimers(['setTimeout'])
    t.after(resetTestTimers)

    const view = render(action('Push'))
    view.rerender(action('Pull'))
    const { container } = view
    assert.equal(
      container.querySelector('.replace-exit-active')?.textContent,
      'Push'
    )
    assert.equal(
      container.querySelector('.replace-enter-active')?.textContent,
      'Pull'
    )

    advanceTimersBy(500)
    assert.equal(container.textContent, 'Pull')
    advanceTimersBy(250)
    assert.ok(container.querySelector('.replace-enter-done'))
  })

  it('replaces the initial suggestion without an animation when disabled', () => {
    const view = render(action('Push', false))
    view.rerender(action('Pull', false))
    assert.equal(view.container.textContent, 'Pull')
    assert.equal(view.container.querySelector('.replace-enter-active'), null)
  })

  it('animates the zoom and full-screen notifications on their DOM nodes', t => {
    enableTestTimers(['setTimeout'])
    t.after(resetTestTimers)

    const zoom = render(<ZoomInfo windowZoomFactor={1} />)
    zoom.rerender(<ZoomInfo windowZoomFactor={1.25} />)
    assert.equal(
      zoom.container.querySelector('.zoom-in-appear')?.textContent,
      '125%'
    )

    const fullscreen = render(<FullScreenInfo windowState="normal" />)
    fullscreen.rerender(<FullScreenInfo windowState="full-screen" />)
    assert.ok(fullscreen.container.querySelector('.toast-animation-appear'))

    advanceTimersBy(750)
    assert.ok(zoom.container.querySelector('.zoom-in-exit-active'))
    advanceTimersBy(2250)
    assert.equal(zoom.container.textContent, '')
    assert.ok(fullscreen.container.querySelector('.toast-animation-exit-active'))
    advanceTimersBy(350)
    assert.equal(fullscreen.container.textContent, '')
  })
})

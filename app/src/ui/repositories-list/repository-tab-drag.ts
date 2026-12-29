import { clamp } from '../../lib/clamp'
import { desktopToken as token } from '../lib/antd-theme'

const dragThreshold = 4
const scrollZone = token.controlHeight
const maxScrollSpeed = 900 // CSS pixels per second

/** The tab order stays fixed in the DOM while the pointer is captured. */
export function startRepositoryTabDrag(
  event: PointerEvent,
  source: HTMLButtonElement,
  scroller: HTMLElement,
  onStart: () => void,
  onFinish: (from: number, to: number) => void
) {
  const { pointerId, clientX: startX, clientY: startY } = event
  const strip = source.parentElement
  const from = Array.from(strip.children).indexOf(source)
  const listeners = new window.AbortController()
  const { signal } = listeners
  let startScroll = 0
  let maxScroll = 0
  let to = from
  let pointerX = startX
  let viewport: DOMRect
  let tabs: Array<{ element: HTMLElement; bounds: DOMRect }> | undefined
  let frame: number | undefined
  let previousTime: number | undefined
  let speed = 0

  // Measure each tab once. The moving edge of the dragged tab needs to pass
  // its neighbour's original midpoint, independent of any preview transforms.
  function preview(scrollLeft = scroller.scrollLeft) {
    const original = tabs[from].bounds
    // Keep the whole label visible while the strip scrolls underneath it.
    const scrollDelta = scrollLeft - startScroll
    const first = tabs[0].bounds.left
    const last = tabs[tabs.length - 1].bounds.right
    const leftLimit = Math.max(first, viewport.left + scrollDelta)
    const rightLimit = Math.min(last, viewport.right + scrollDelta)
    const dx = clamp(
      pointerX - startX + scrollDelta,
      leftLimit - original.left,
      rightLimit - original.right
    )
    source.style.transform = `translateX(${dx}px)`

    const direction = Math.sign(dx)
    const edge = (direction > 0 ? original.right : original.left) + dx
    let next = from
    while (direction !== 0 && tabs[next + direction]) {
      const { left, right } = tabs[next + direction].bounds
      if ((edge - (left + right) / 2) * direction < 0) break
      next += direction
    }

    if (next === to) return
    const offset = original.width + token.marginXXS
    for (let i = Math.min(to, next); i <= Math.max(to, next); i++) {
      if (i === from) continue
      const displaced = i >= Math.min(from, next) && i <= Math.max(from, next)
      tabs[i].element.style.transform = displaced
        ? `translateX(${-direction * offset}px)`
        : ''
    }
    to = next
  }

  function scroll(time: number) {
    frame = undefined
    const elapsed =
      previousTime === undefined ? 16 : Math.min(time - previousTime, 40)
    previousTime = time
    const before = scroller.scrollLeft
    // Chromium rounds scroll offsets. Keep moving even at the edge of the zone.
    const distance = Math.max(1, (Math.abs(speed) * elapsed) / 1000)
    scroller.scrollLeft = clamp(
      before + Math.sign(speed) * distance,
      0,
      maxScroll
    )
    const after = scroller.scrollLeft
    if (after === before) return
    preview(after)
    if (canScroll(after)) frame = requestAnimationFrame(scroll)
  }

  function canScroll(scrollLeft: number) {
    return speed < 0 ? scrollLeft > 0 : speed > 0 && scrollLeft < maxScroll
  }

  function move(e: PointerEvent) {
    if (e.pointerId !== pointerId) return
    if (!(e.buttons & 1)) {
      cancel()
      return
    }
    pointerX = e.clientX
    if (!tabs) {
      if (Math.hypot(pointerX - startX, e.clientY - startY) < dragThreshold) {
        return
      }
      startScroll = scroller.scrollLeft
      maxScroll = scroller.scrollWidth - scroller.clientWidth
      viewport = scroller.getBoundingClientRect()
      tabs = Array.from(strip.children, element => ({
        element: element as HTMLElement,
        bounds: element.getBoundingClientRect(),
      }))
      // Wheel and trackpad scrolling can move the strip under a still pointer.
      scroller.addEventListener('scroll', onScroll, { signal })
      onStart()
    }
    const scrollLeft = scroller.scrollLeft
    preview(scrollLeft)

    const left = viewport.left + scrollZone - pointerX
    const right = pointerX - (viewport.right - scrollZone)
    speed =
      clamp((Math.max(0, right) - Math.max(0, left)) / scrollZone, -1, 1) *
      maxScrollSpeed
    const scrolling = canScroll(scrollLeft)
    if (!scrolling && frame !== undefined) {
      cancelAnimationFrame(frame)
      frame = undefined
    } else if (scrolling && frame === undefined) {
      previousTime = undefined
      frame = requestAnimationFrame(scroll)
    }
  }

  function onScroll() {
    if (frame === undefined) preview()
  }

  function finish(commit: boolean) {
    listeners.abort()
    if (frame !== undefined) cancelAnimationFrame(frame)
    if (source.hasPointerCapture?.(pointerId)) {
      source.releasePointerCapture(pointerId)
    }
    if (tabs) {
      for (let i = Math.min(from, to); i <= Math.max(from, to); i++) {
        tabs[i].element.style.transform = ''
      }
      if (!commit) scroller.scrollLeft = startScroll
    }
    onFinish(from, commit ? to : from)
  }

  function release(e: PointerEvent) {
    if (e.pointerId !== pointerId || e.button !== 0) return
    if (tabs) {
      pointerX = e.clientX
      preview()
    }
    finish(true)
  }

  function cancelPointer(e: PointerEvent) {
    if (e.pointerId === pointerId) cancel()
  }

  function keyDown(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      cancel()
    }
  }

  function cancel() {
    finish(false)
  }

  source.setPointerCapture?.(pointerId)
  window.addEventListener('pointermove', move, { capture: true, signal })
  window.addEventListener('pointerup', release, { capture: true, signal })
  window.addEventListener('pointercancel', cancelPointer, {
    capture: true,
    signal,
  })
  source.addEventListener('lostpointercapture', cancelPointer, { signal })
  window.addEventListener('keydown', keyDown, { capture: true, signal })
  window.addEventListener('blur', cancel, { signal })
  return cancel
}

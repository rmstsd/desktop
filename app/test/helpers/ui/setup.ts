import escapeCSS from 'css.escape'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'node:test'

// jsdom lacks CSS.escape, used by React Aria for metadata selectors.
if (globalThis.CSS === undefined) {
  const css = { escape: escapeCSS }
  Object.assign(window, { CSS: css })
  Object.assign(globalThis, { CSS: css })
}

// React Aria scrolls the selected list item into view when opening a menu.
if (window.Element.prototype.scrollTo === undefined) {
  window.Element.prototype.scrollTo = function (
    x?: number | ScrollToOptions,
    y?: number
  ) {
    if (typeof x === 'number') {
      this.scrollLeft = x
      this.scrollTop = y ?? 0
    } else {
      this.scrollLeft = x?.left ?? this.scrollLeft
      this.scrollTop = x?.top ?? this.scrollTop
    }
  }
}

class TestResizeObserver {
  public observe() {}

  public unobserve() {}

  public disconnect() {}
}

if (globalThis.ResizeObserver === undefined) {
  Object.assign(globalThis, {
    ResizeObserver: TestResizeObserver,
  })
}

if (typeof window !== 'undefined' && window.ResizeObserver === undefined) {
  Object.assign(window, { ResizeObserver: globalThis.ResizeObserver })
}

if (
  typeof window !== 'undefined' &&
  globalThis.CustomEvent !== window.CustomEvent
) {
  Object.assign(globalThis, {
    CustomEvent: window.CustomEvent,
    Event: window.Event,
  })
}

afterEach(() => cleanup())

import type { KeyboardEvent } from 'react'

export type DropdownState = 'closed' | 'open'

// App menus and repository panes are positioned below the title bar. Limit
// their backdrop to the workspace so adjacent menu buttons remain reachable.
export function positionFoldout(container: HTMLDivElement | null) {
  const anchor = container?.parentElement
  const pane = container?.querySelector<HTMLElement>(':scope > .foldout')
  if (!container || !anchor || !pane) return
  const toolbar = anchor.closest('#desktop-app-toolbar')
  const update = () => {
    const { left, bottom, width } = anchor.getBoundingClientRect()
    // Leave the full toolbar reachable, including the space below its buttons.
    container.style.top =
      (toolbar?.getBoundingClientRect().bottom ?? bottom) + 'px'
    pane.style.minWidth = width + 'px'
    pane.style.left =
      Math.max(0, Math.min(left, window.innerWidth - pane.offsetWidth)) + 'px'
  }
  update()
  const observer = new ResizeObserver(update)
  observer.observe(anchor)
  observer.observe(pane)
  if (toolbar) observer.observe(toolbar)
  window.addEventListener('resize', update)
  return () => {
    observer.disconnect()
    window.removeEventListener('resize', update)
  }
}

export function dismissFoldout(event: KeyboardEvent, close: () => void) {
  if (!event.defaultPrevented && event.key === 'Escape') {
    event.preventDefault()
    close()
  }
}

export const foldoutFocusOptions = {
  allowOutsideClick: true,
  clickOutsideDeactivates: false,
  escapeDeactivates: false,
  fallbackFocus: () =>
    document.querySelector<HTMLElement>('#foldout-container > .foldout') ??
    document.body,
}

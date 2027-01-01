import type { KeyboardEvent } from 'react'

export type DropdownState = 'closed' | 'open'

// Toolbar foldouts use a separate pane inside a workspace-sized backdrop.
export function positionFoldout(container: HTMLDivElement | null) {
  const pane = container?.querySelector<HTMLElement>(':scope > .foldout')
  if (container && pane) return positionPopup(container, pane)
}

export function positionPopup(
  container: HTMLDivElement,
  pane: HTMLElement = container
) {
  const anchor = container.parentElement
  if (!anchor) return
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

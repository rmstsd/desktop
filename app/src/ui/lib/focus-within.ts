// Coalesce focus changes within a virtualized list or sidebar. React 19
// runs the ref cleanup before removing the subtree.
export function trackFocusWithin(notify: (focused: boolean) => void) {
  return (element: HTMLElement | null) => {
    if (!element) return
    let frame: number | undefined
    function changed(event: FocusEvent) {
      if (frame !== undefined) cancelAnimationFrame(frame)
      const focused = event.type === 'focusin'
      frame = requestAnimationFrame(() => {
        frame = undefined
        notify(focused)
      })
    }
    element.addEventListener('focusin', changed)
    element.addEventListener('focusout', changed)
    return () => {
      if (frame !== undefined) cancelAnimationFrame(frame)
      element.removeEventListener('focusin', changed)
      element.removeEventListener('focusout', changed)
    }
  }
}

export function preserveChildFocus(event: React.MouseEvent<HTMLElement>) {
  if (event.target === event.currentTarget) event.preventDefault()
}

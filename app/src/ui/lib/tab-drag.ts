import { dragAndDropManager } from '../../lib/drag-and-drop-manager'

/** Hovering a destination during a drag selects it after half a second. */
export function selectOnDragHover(
  tab: HTMLElement,
  index: number,
  selectedIndex: number,
  select: (index: number) => void,
  enabled = true
) {
  if (
    !enabled ||
    index === selectedIndex ||
    !dragAndDropManager.isDragInProgress
  )
    return
  const timer = window.setTimeout(() => {
    if (tab.isConnected && dragAndDropManager.isDragInProgress) select(index)
  }, 500)
  tab.addEventListener('mouseleave', () => window.clearTimeout(timer), {
    once: true,
  })
}

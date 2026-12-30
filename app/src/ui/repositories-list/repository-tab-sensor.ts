import {
  type Activators,
  PointerSensor,
  type PointerSensorOptions,
  type SensorInstance,
  type SensorProps,
} from '@dnd-kit/core'
import type { RefObject } from 'react'
import { flushSync } from 'react-dom'

interface ITabSensorOptions extends PointerSensorOptions {
  readonly cancelDrag: RefObject<(() => void) | null>
}

// Forward the first movement past the threshold to dnd-kit. The default
// PointerSensor consumes it and suppresses all document clicks for 50 ms
// after a drop. The tab strip only needs to suppress the drag's own click.
export class RepositoryTabSensor implements SensorInstance {
  public static readonly activators: Activators<ITabSensorOptions> =
    PointerSensor.activators
  public readonly autoScrollEnabled = true

  public constructor(props: SensorProps<ITabSensorOptions>) {
    const { pointerId, clientX: x, clientY: y } = props.event as PointerEvent
    const tab = props.activeNode.node.current
    const listeners = new window.AbortController()
    const { signal } = listeners
    let dragging = false

    const finish = (commit: boolean) => {
      listeners.abort()
      props.options.cancelDrag.current = null
      if (tab.hasPointerCapture?.(pointerId))
        tab.releasePointerCapture(pointerId)
      if (commit && dragging) props.onEnd()
      else props.onCancel()
    }
    const cancel = () => finish(false)
    props.options.cancelDrag.current = cancel

    const move = (event: PointerEvent) => {
      if (event.pointerId !== pointerId) return
      if (!(event.buttons & 1)) return cancel()
      if (!dragging) {
        if (Math.hypot(event.clientX - x, event.clientY - y) < 4) return
        dragging = true
        tab.setPointerCapture?.(pointerId)
        // Measure the starting position before dnd-kit infers scroll direction.
        flushSync(() => props.onStart({ x, y }))
      }
      props.onMove({ x: event.clientX, y: event.clientY })
    }
    const release = (event: PointerEvent) => {
      if (event.pointerId === pointerId && event.button === 0) finish(true)
    }
    const cancelPointer = (event: PointerEvent) => {
      if (event.pointerId !== pointerId) return
      // A touch may transfer implicit capture from the label inside the tab.
      if (event.type === 'lostpointercapture' && event.target !== tab) return
      cancel()
    }
    const keyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      cancel()
    }

    window.addEventListener('pointermove', move, { signal, capture: true })
    window.addEventListener('pointerup', release, { signal, capture: true })
    window.addEventListener('pointercancel', cancelPointer, {
      signal,
      capture: true,
    })
    tab.addEventListener('lostpointercapture', cancelPointer, { signal })
    window.addEventListener('keydown', keyDown, { signal, capture: true })
    window.addEventListener('blur', cancel, { signal })
  }
}

import * as React from 'react'
import { dragAndDropManager } from '../../lib/drag-and-drop-manager'
import { mouseScroller } from '../../lib/mouse-scroller'
import { desktopToken as token } from './antd-theme'
import { DropTargetSelector } from '../../models/drag-drop'

interface IDraggableProps {
  readonly children?: React.ReactNode

  /**
   * Callback for when a drag starts - user must hold down (mouse down event)
   * and move the mouse (mouse move event)
   */
  readonly onDragStart: () => void

  /**
   * Callback for when the drag ends - user releases mouse (mouse up event) or
   * mouse goes out of screen
   *
   * @param dropTargetSelector - if the last element the mouse was over
   * before the mouse up event matches one of the dropTargetSelectors provided,
   * it is that selector enum
   */
  readonly onDragEnd?: (
    dropTargetSelector: DropTargetSelector | undefined
  ) => void

  /** Callback to render a drag element inside the #dragElement */
  readonly onRenderDragElement: () => void

  /** Callback to remove a drag element inside the #dragElement */
  readonly onRemoveDragElement: () => void

  /** Whether dragging is enabled */
  readonly isEnabled: boolean

  /** An array of css selectors for elements that are valid drop targets. */
  readonly dropTargetSelectors: ReadonlyArray<DropTargetSelector>
}

export class Draggable extends React.Component<IDraggableProps> {
  private origin: { x: number; y: number } | null = null
  private hasDragStarted = false
  private dragElement: HTMLElement | null = null

  public componentWillUnmount() {
    // Scrolling a virtual list can unmount the source row mid-drag. Its
    // document listeners must keep tracking the drag until release or cancel.
    if (!this.hasDragStarted) {
      this.cancelDrag()
    }
  }

  /**
   * A user can drag a commit if they are holding down the left mouse button or
   * event.button === 0
   *
   * Exceptions:
   *  - macOS allow emulating a right click by holding down the ctrl and left
   *    mouse button.
   *  - user can not drag during a shift click
   *
   * All other MouseEvent.button values are:
   * 2: right button/pen barrel button
   * 1: middle button
   * X1, X2: mouse back/forward buttons
   * 5: pen eraser
   * -1: No button changed
   *
   * Ref: https://www.w3.org/TR/pointerevents/#the-button-property
   *
   * */
  private canDragCommit(event: React.MouseEvent<HTMLDivElement>): boolean {
    const isSpecialClick =
      event.button !== 0 ||
      (__DARWIN__ && event.button === 0 && event.ctrlKey) ||
      event.shiftKey

    return !isSpecialClick && this.props.isEnabled
  }

  private onMouseDown = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!this.canDragCommit(event)) {
      return
    }

    this.origin = { x: event.clientX, y: event.clientY }
    document.addEventListener('mousemove', this.onMouseMove, true)
    document.addEventListener('mouseup', this.onMouseUp)
    window.addEventListener('keydown', this.onKeyDown, true)
    window.addEventListener('blur', this.cancelDrag)
  }

  private onMouseMove = (event: MouseEvent) => {
    if (this.origin === null) {
      return
    }
    if ((event.buttons & 1) === 0) {
      this.cancelDrag()
      return
    }

    const { clientX: x, clientY: y } = event
    if (!this.hasDragStarted) {
      // Ignore click jitter without missing a quick drag between rows.
      if (Math.hypot(x - this.origin.x, y - this.origin.y) < 4) {
        return
      }
      if (!this.props.isEnabled) {
        this.cancelDrag()
        return
      }
      this.hasDragStarted = true
      document.getSelection()?.removeAllRanges()
      this.dragElement = document.getElementById('dragElement')
      this.props.onDragStart()
      this.props.onRenderDragElement()
      dragAndDropManager.dragStarted()
    }

    event.preventDefault()
    if (this.dragElement !== null) {
      // Percentages in translate refer to the preview itself, including when
      // it mounts a frame after the first move. Keep it inside the window.
      const gap = token.margin
      const left = `clamp(${gap}px, ${x + gap}px, 100vw - 100% - ${gap}px)`
      const top =
        window.innerHeight - y < token.controlHeight * 3
          ? `max(${gap}px, ${y - gap}px - 100%)`
          : `${y + gap}px`
      this.dragElement.style.transform = `translate(${left}, ${top})`
    }

    const target = document.elementFromPoint(x, y)
    if (target === null) {
      mouseScroller.clearScrollTimer()
    } else {
      mouseScroller.setupMouseScroll(target, y)
    }
  }

  private onMouseUp = (event: MouseEvent) => {
    if (event.button !== 0) {
      return
    }
    const target = event.target
    this.endDrag(
      this.hasDragStarted && target instanceof Element
        ? this.props.dropTargetSelectors.find(selector =>
            target.closest(selector)
          )
        : undefined
    )
  }

  private onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      this.cancelDrag()
    }
  }

  private cancelDrag = () => this.endDrag(undefined)

  private endDrag(target: DropTargetSelector | undefined) {
    if (this.origin === null) {
      return
    }
    this.origin = null
    document.removeEventListener('mousemove', this.onMouseMove, true)
    document.removeEventListener('mouseup', this.onMouseUp)
    window.removeEventListener('keydown', this.onKeyDown, true)
    window.removeEventListener('blur', this.cancelDrag)

    if (this.hasDragStarted) {
      this.hasDragStarted = false
      this.dragElement = null
      mouseScroller.clearScrollTimer()
      this.props.onRemoveDragElement()
      this.props.onDragEnd?.(target)
      dragAndDropManager.dragEnded(target)
    }
  }

  public render() {
    return (
      <div
        className="draggable"
        onMouseDown={this.onMouseDown}
        style={{ userSelect: this.props.isEnabled ? 'none' : undefined }}
      >
        {this.props.children}
      </div>
    )
  }
}

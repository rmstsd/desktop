import { Surface } from '../lib/antd-ui/surface'
import { Button as HeroButton } from '../lib/antd-ui/button'
import * as React from 'react'
import classNames from 'classnames'
import { clamp } from '../../lib/clamp'
import { AriaLiveContainer } from '../accessibility/aria-live-container'

export const DefaultMaxWidth = 350
export const DefaultMinWidth = 200

/** This class is assigned to the containing div of the element and used in
 * determining whether the resizable is focused. */
export const resizableComponentClass = 'resizable-component'

export enum ResizeDirection {
  Increase = 'Increase',
  Decrease = 'Decrease',
}

export interface IResizableState {
  /** The message that is announced to screen reader users to inform them of
   * resizable panel state */
  readonly resizeMessage: string

  /** Whether the panel is currently being resized by dragging the handle */
  readonly isDragging: boolean

  /** Live width while dragging, before the app store is updated on release */
  readonly dragWidth: number | null
}

/**
 * Component abstracting a resizable panel.
 *
 * Note: this component is pure, consumers must subscribe to the
 * onResize and onReset event and update the width prop accordingly.
 */
export class Resizable extends React.Component<
  IResizableProps,
  IResizableState
> {
  private resizeContainer: HTMLDivElement | null = null
  private startWidth: number | null = null
  private startX: number | null = null
  private pendingClientX: number | null = null
  private animationFrame: number | null = null
  private lastDirection: ResizeDirection | null = null

  public constructor(props: IResizableProps) {
    super(props)
    this.state = { resizeMessage: '', isDragging: false, dragWidth: null }
  }

  public componentWillUnmount() {
    this.unsubscribeFromGlobalEvents()
  }

  public componentDidUpdate(prevProps: IResizableProps) {
    const { dragWidth, isDragging } = this.state
    if (
      dragWidth !== null &&
      !isDragging &&
      (prevProps.width !== this.props.width ||
        prevProps.minimumWidth !== this.props.minimumWidth ||
        prevProps.maximumWidth !== this.props.maximumWidth)
    ) {
      // The store caught up; drop the temporary width.
      this.setState({ dragWidth: null })
    }
  }

  /**
   * Returns the current width as determined by props.
   *
   * This value will be constrained by the maximum and minimum
   * with props and might not be identical to that of props.width.
   */
  private getCurrentWidth() {
    return this.clampWidth(this.props.width)
  }

  /**
   * Constrains the provided width to lie within the minimum and
   * maximum widths as determined by props
   */
  private clampWidth(width: number) {
    const { minimumWidth: min, maximumWidth: max } = this.props
    return clamp(width, min ?? DefaultMinWidth, max ?? DefaultMaxWidth)
  }

  /**
   * Handler for when the user presses the mouse button over the resize
   * handle.
   */
  private handleDragStart = (e: React.MouseEvent<any>) => {
    this.startX = e.clientX
    this.startWidth = this.getCurrentWidth()
    this.lastDirection = null

    document.addEventListener('mousemove', this.handleDragMove)
    document.addEventListener('mouseup', this.handleDragStop)
    document.body.classList.add('resizing-horizontal')
    this.setState({ isDragging: true })

    e.preventDefault()
  }

  /**
   * Handler for when the user moves the mouse while dragging
   */
  private handleDragMove = (e: MouseEvent) => {
    if (this.startWidth === null || this.startX === null) {
      return
    }

    const deltaX = e.clientX - this.startX
    this.lastDirection =
      deltaX > 0 ? ResizeDirection.Increase : ResizeDirection.Decrease
    this.pendingClientX = e.clientX

    // Coalesce pointer events to one resize per animation frame so dragging
    // stays smooth even when the app store update is expensive.
    if (this.animationFrame === null) {
      this.animationFrame = window.requestAnimationFrame(this.flushResize)
    }

    e.preventDefault()
  }

  /**
   * Live update while dragging: only this panel follows the pointer. The app
   * store (and with it every other pane) is updated once on mouse up, which
   * keeps the rest of the window from flickering on every pointer event.
   */
  private flushResize = () => {
    this.animationFrame = null

    const clientX = this.pendingClientX
    this.pendingClientX = null

    if (clientX === null || this.startWidth === null || this.startX === null) {
      return
    }

    const newWidth = this.clampWidth(this.startWidth + (clientX - this.startX))
    if (newWidth !== this.state.dragWidth) {
      this.setState({ dragWidth: newWidth })
    }
  }

  private cancelPendingResize() {
    if (this.animationFrame !== null) {
      window.cancelAnimationFrame(this.animationFrame)
      this.animationFrame = null
    }
    this.pendingClientX = null
  }

  private unsubscribeFromGlobalEvents() {
    document.removeEventListener('mousemove', this.handleDragMove)
    document.removeEventListener('mouseup', this.handleDragStop)
    document.body.classList.remove('resizing-horizontal')
    this.cancelPendingResize()
  }

  /**
   * Handler for when the user lets go of the mouse button during
   * a resize operation.
   */
  private handleDragStop = (e: MouseEvent) => {
    let finalWidth: number | null = null
    if (this.startWidth !== null && this.startX !== null) {
      finalWidth = this.clampWidth(
        this.startWidth + (e.clientX - this.startX)
      )
    }

    this.cancelPendingResize()
    this.unsubscribeFromGlobalEvents()
    this.startX = null
    this.startWidth = null

    const direction = this.lastDirection
    this.lastDirection = null
    if (direction !== null) {
      this.updateResizeMessage(direction)
    }

    if (finalWidth !== null && finalWidth !== this.getCurrentWidth()) {
      // Commit the final width once the pointer is released.
      this.props.onResize(finalWidth)
      this.setState({ isDragging: false })
    } else {
      this.setState({ isDragging: false, dragWidth: null })
    }

    e.preventDefault()
  }

  /**
   * Handler for when a user uses keyboard shortcuts to increase the size the
   * active resizable
   */
  private handleMenuResizeEventIncrease = (
    ev?: Event | React.SyntheticEvent<unknown>
  ) => {
    this.handleMenuResizeEvent(ResizeDirection.Increase)
    ev?.preventDefault()
  }

  /**
   * Handler for when a user uses keyboard shortcuts to decrease the size the
   * active resizable
   */
  private handleMenuResizeEventDecrease = (
    ev?: Event | React.SyntheticEvent<unknown>
  ) => {
    this.handleMenuResizeEvent(ResizeDirection.Decrease)
    ev?.preventDefault()
  }

  /**
   * Handler for when a user uses keyboard shortcuts to resize the size the
   * active resizable
   */
  private handleMenuResizeEvent(resizeDirection: ResizeDirection) {
    const { width } = this.props
    const changedWidth =
      resizeDirection === ResizeDirection.Decrease ? width - 5 : width + 5

    const newWidth = this.clampWidth(changedWidth)

    this.updateResizeMessage(resizeDirection)
    this.props.onResize(this.clampWidth(newWidth))
  }

  /**
   * Adds and removes listeners for custom events fired when user users keyboard
   * to resize the active resizable
   */
  private onResizableRef = (ref: HTMLDivElement | null) => {
    if (ref === null) {
      this.resizeContainer?.removeEventListener(
        'increase-active-resizable-width',
        this.handleMenuResizeEventIncrease
      )
      this.resizeContainer?.removeEventListener(
        'decrease-active-resizable-width',
        this.handleMenuResizeEventDecrease
      )
    } else {
      ref.addEventListener(
        'increase-active-resizable-width',
        this.handleMenuResizeEventIncrease
      )
      ref.addEventListener(
        'decrease-active-resizable-width',
        this.handleMenuResizeEventDecrease
      )
    }
    this.resizeContainer = ref
  }

  private getResizePercentage() {
    const minWidth = this.props.minimumWidth ?? 0
    const maxWidth = this.props.maximumWidth ?? DefaultMaxWidth
    const currentWidth = this.state.dragWidth ?? this.getCurrentWidth()
    return Math.round(
      ((currentWidth - minWidth) / (maxWidth - minWidth)) * 100
    )
  }

  private updateResizeMessage(direction: ResizeDirection) {
    const directionMessage =
      direction === ResizeDirection.Increase ? 'increased' : 'decreased'
    this.setState(prev => ({
      resizeMessage: `${
        this.props.description
      } width ${directionMessage}. Set to ${this.getResizePercentage()}%`,
      isDragging: prev.isDragging,
    }))
  }

  public render() {
    const style: React.CSSProperties = {
      width: this.state.dragWidth ?? this.getCurrentWidth(),
      maxWidth: this.props.maximumWidth,
      minWidth: this.props.minimumWidth,
    }

    return (
      <Surface
        id={this.props.id}
        className={classNames(resizableComponentClass, this.props.className)}
        style={style}
        ref={this.onResizableRef}
      >
        {this.props.children}
        <HeroButton
          variant="ghost"
          size="sm"
          // Prevent form submission with this button
          type="button"
          excludeFromTabOrder={true}
          onMouseDown={this.handleDragStart}
          onDoubleClick={this.props.onReset}
          className={classNames('resize-handle', {
            'resize-handle--dragging': this.state.isDragging,
          })}
          aria-label="Resize handle"
        />
        <AriaLiveContainer
          message={this.state.resizeMessage}
          trackedUserInput={this.state.resizeMessage}
        />
      </Surface>
    )
  }
}

export interface IResizableProps {
  readonly children?: React.ReactNode

  readonly width: number

  /** The maximum width the panel can be resized to.
   *
   * @default 350
   */
  readonly maximumWidth?: number

  /**
   * The minimum width the panel can be resized to.
   *
   * @default 150
   */
  readonly minimumWidth?: number

  /** The optional ID for the root element. */
  readonly id?: string

  /** Optional class for the panel. */
  readonly className?: string

  /** Used to describe which resizable was updated to screen reader users */
  readonly description: string

  /**
   * Handler called when the width of the component has changed
   * through an explicit resize event (dragging the handle).
   */
  readonly onResize: (newWidth: number) => void

  /**
   * Handler called when the resizable component has been
   * reset (ie restored to its original width by double clicking
   * on the resize handle).
   */
  readonly onReset: () => void
}

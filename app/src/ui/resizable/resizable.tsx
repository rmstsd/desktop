import { Button, ConfigProvider } from 'antd'
import * as React from 'react'
import { createPortal } from 'react-dom'
import classNames from 'classnames'
import { clamp } from '../../lib/clamp'
import { AriaLiveContainer } from '../accessibility/aria-live-container'
import { desktopToken as token, resizeHandleTheme } from '../lib/antd-theme'

const resizeCursor = 'ew-resize'

interface IResizeDrag {
  readonly handle: HTMLElement
  readonly pointerId: number
  readonly startWidth: number
  readonly startX: number
  clientX: number
}

export const DefaultMaxWidth = 350
export const DefaultMinWidth = 200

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
  private drag: IResizeDrag | null = null
  private animationFrame: number | null = null

  public constructor(props: IResizableProps) {
    super(props)
    this.state = { resizeMessage: '', isDragging: false, dragWidth: null }
  }

  public componentWillUnmount() {
    this.releaseDrag()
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

  private handleDragStart = (e: React.PointerEvent<HTMLElement>) => {
    if (this.drag || e.button !== 0 || e.isPrimary === false) {
      return
    }

    const { currentTarget: handle, pointerId, clientX } = e
    handle.setPointerCapture(pointerId)
    this.drag = {
      handle,
      pointerId,
      startWidth: this.state.dragWidth ?? this.getCurrentWidth(),
      startX: clientX,
      clientX,
    }
    window.addEventListener('blur', this.cancelDrag)
    this.setState({ isDragging: true })
    e.preventDefault()
  }

  private handleDragMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!this.drag || this.drag.pointerId !== e.pointerId) {
      return
    }

    this.drag.clientX = e.clientX
    // Only preview the latest width locally. The store updates on release.
    if (this.animationFrame === null) {
      this.animationFrame = window.requestAnimationFrame(this.flushResize)
    }
  }

  private flushResize = () => {
    this.animationFrame = null
    if (!this.drag) {
      return
    }
    const { startWidth, startX, clientX } = this.drag
    const dragWidth = this.clampWidth(startWidth + clientX - startX)
    if (dragWidth !== this.state.dragWidth) {
      this.setState({ dragWidth })
    }
  }

  private releaseDrag() {
    if (!this.drag) {
      return
    }
    const { handle, pointerId } = this.drag
    this.drag = null
    window.removeEventListener('blur', this.cancelDrag)
    if (this.animationFrame !== null) {
      window.cancelAnimationFrame(this.animationFrame)
      this.animationFrame = null
    }
    if (handle.hasPointerCapture(pointerId)) {
      handle.releasePointerCapture(pointerId)
    }
  }

  private cancelDrag = () => {
    this.releaseDrag()
    this.setState({ isDragging: false, dragWidth: null })
  }

  private handleDragCancel = (e: React.PointerEvent<HTMLElement>) => {
    if (this.drag?.pointerId === e.pointerId) {
      this.cancelDrag()
    }
  }

  private handleDragStop = (e: React.PointerEvent<HTMLElement>) => {
    if (!this.drag || this.drag.pointerId !== e.pointerId) {
      return
    }

    // The release can arrive before the last animation frame.
    const { startWidth, startX } = this.drag
    const width = this.clampWidth(startWidth + e.clientX - startX)
    if (width === this.getCurrentWidth()) {
      this.cancelDrag()
      return
    }

    this.releaseDrag()
    const direction =
      width > startWidth ? ResizeDirection.Increase : ResizeDirection.Decrease
    this.setState({ isDragging: false, dragWidth: width })
    this.updateResizeMessage(direction, width)
    this.props.onResize(width)
  }

  private getResizePercentage(currentWidth: number) {
    const minWidth = this.props.minimumWidth ?? 0
    const maxWidth = this.props.maximumWidth ?? DefaultMaxWidth
    return Math.round(
      ((currentWidth - minWidth) / (maxWidth - minWidth)) * 100
    )
  }

  private updateResizeMessage(direction: ResizeDirection, width: number) {
    const directionMessage =
      direction === ResizeDirection.Increase ? 'increased' : 'decreased'
    this.setState({
      resizeMessage: `${
        this.props.description
      } width ${directionMessage}. Set to ${this.getResizePercentage(width)}%`,
    })
  }

  public render() {
    const style: React.CSSProperties = {
      width: this.state.dragWidth ?? this.getCurrentWidth(),
      maxWidth: this.props.maximumWidth,
      minWidth: this.props.minimumWidth,
    }

    return (
      <div
        id={this.props.id}
        className={classNames(
          'content-surface',
          'resizable-component',
          this.props.className
        )}
        style={style}
      >
        {this.props.children}
        <ConfigProvider theme={resizeHandleTheme}>
          <Button
            type="text"
            size="small"
            tabIndex={-1}
            className={classNames('resize-handle', {
              'resize-handle--dragging': this.state.isDragging,
            })}
            style={{
              borderRadius: 0,
              border: 0,
              backgroundColor: this.state.isDragging
                ? token.colorPrimary
                : undefined,
              transitionProperty: 'background-color',
              cursor: resizeCursor,
              touchAction: 'none',
            }}
            onPointerDown={this.handleDragStart}
            onPointerMove={this.handleDragMove}
            onPointerUp={this.handleDragStop}
            onPointerCancel={this.handleDragCancel}
            onLostPointerCapture={this.handleDragCancel}
            onDoubleClick={this.props.onReset}
          >
            <span className="sr-only">Resize handle</span>
          </Button>
        </ConfigProvider>
        {/* 拖到编辑器或按钮上时，光标仍跟随分隔条。 */}
        {this.state.isDragging &&
          createPortal(
            <div
              className="resize-cursor-overlay"
              style={{
                position: 'fixed',
                inset: 0,
                zIndex: token.zIndexPopupBase + 100,
                cursor: resizeCursor,
                userSelect: 'none',
              }}
            />,
            document.body
          )}
        <AriaLiveContainer
          message={this.state.resizeMessage}
          trackedUserInput={this.state.resizeMessage}
        />
      </div>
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

import * as React from 'react'
import { createPortal } from 'react-dom'
import { List } from 'monaco-editor/esm/vs/base/browser/ui/list/listWidget.js'
import { mouseScroller } from '../../../lib/mouse-scroller'
import { desktopToken as token } from '../antd-theme'

// The standalone editor ships the VS Code list widget without declarations.
// Keep the small part of its API used by Desktop in this adapter.
interface IListWidget {
  readonly length: number
  readonly renderHeight: number
  readonly scrollHeight: number
  scrollTop: number
  ariaLabel: string
  element(index: number): number
  splice(start: number, deleteCount: number, heights: number[]): void
  layout(height: number, width: number): void
  reveal(index: number, relativeTop?: number): void
  getHTMLElement(): HTMLElement
  domFocus(): void
  onDidScroll(listener: () => void): { dispose(): void }
  dispose(): void
}

interface IMonacoListProps {
  readonly id?: string
  readonly role?: 'listbox' | 'list'
  readonly label?: string
  readonly tabIndex: number
  readonly multipleSelection: boolean
  readonly rowCount: number
  readonly rowHeight: number | ((info: { index: number }) => number)
  readonly rowRenderer: (index: number) => React.ReactNode
  readonly firstSelectable: number | null
  readonly initialSelection?: number
  readonly scrollToRow?: number
  readonly setScrollTop?: number
  readonly onScroll?: (top: number, height: number) => void
  readonly onKeyDown: React.KeyboardEventHandler<HTMLDivElement>
}

// Monaco recycles the row containers synchronously. Publish the whole range
// after a scroll or splice so React never sees a partially recycled list.
class VisibleRows {
  public readonly templateId = 'desktop-row'
  private readonly containers = new Map<number, HTMLElement>()
  private snapshot: ReadonlyArray<[number, HTMLElement]> = []
  private dirty = false
  private notify?: () => void

  public renderTemplate(container: HTMLElement) {
    // Drag insertion markers straddle the boundary between adjacent rows.
    container.style.overflow = 'visible'
    return container
  }

  public renderElement(_height: number, index: number, container: HTMLElement) {
    this.containers.set(index, container)
    this.dirty = true
  }

  public disposeElement(_height: number, index: number) {
    // Monaco uses index -1 when disposing the entire widget.
    if (index === -1) {
      this.containers.clear()
    } else {
      this.containers.delete(index)
    }
    this.dirty = true
  }

  public disposeTemplate() {
    // React owns the portal contents, Monaco owns the container.
  }

  public publish() {
    if (this.dirty) {
      this.dirty = false
      this.snapshot = Array.from(this.containers)
      this.notify?.()
    }
  }

  public getSnapshot = () => this.snapshot

  public subscribe = (notify: () => void) => {
    this.notify = notify
    return () => {
      this.notify = undefined
    }
  }
}

// Keep the React tree (including theme, context and event propagation) intact.
// Scrolling one row only mounts the newly visible row.
const VisibleRow = React.memo(function VisibleRow({
  index,
  rowRenderer,
}: Pick<IMonacoListProps, 'rowRenderer'> & { index: number }) {
  return rowRenderer(index)
})

function RowPortals({
  rows,
  rowCount,
  rowRenderer,
}: Pick<IMonacoListProps, 'rowCount' | 'rowRenderer'> & { rows: VisibleRows }) {
  const visible = React.useSyncExternalStore(rows.subscribe, rows.getSnapshot)
  return visible.map(([index, container]) =>
    index < rowCount
      ? createPortal(
          <VisibleRow index={index} rowRenderer={rowRenderer} />,
          container,
          index
        )
      : null
  )
}

export class MonacoList extends React.Component<IMonacoListProps> {
  private readonly host = React.createRef<HTMLDivElement>()
  private readonly rows = new VisibleRows()
  private widget?: IListWidget
  private observer?: ResizeObserver
  private unregister?: () => void
  private scrollSubscription?: { dispose(): void }
  private pendingScrollTop?: number
  private initial = true
  private pendingReveal = false

  public get renderHeight() {
    return this.widget?.renderHeight
  }

  public focus() {
    this.widget?.domFocus()
  }

  public reveal(index: number) {
    const list = this.widget
    if (list && index >= 0 && index < list.length) {
      // Keep leading group headers and folders visible above the first result.
      list.reveal(index, index === this.props.firstSelectable ? 1 : undefined)
    }
  }

  public scrollToTop() {
    this.pendingScrollTop = 0
    this.restoreScroll()
  }

  public componentDidMount() {
    this.initial = true
    this.pendingScrollTop = this.props.setScrollTop
    const host = this.host.current!
    const list: IListWidget = new List(
      'Desktop',
      host,
      {
        getHeight: (height: number) => height,
        getTemplateId: () => this.rows.templateId,
      },
      [this.rows],
      {
        initialSize: { height: 0, width: 0 },
        // Desktop handles selection, keyboard navigation and drag/drop.
        keyboardSupport: false,
        mouseSupport: false,
        multipleSelectionSupport: this.props.multipleSelection,
        setRowLineHeight: false,
        useShadows: false,
      }
    )
    this.widget = list
    const root = list.getHTMLElement()
    this.unregister = mouseScroller.registerScrollable(root, list)
    const slider = root.querySelector<HTMLElement>(
      '.scrollbar.vertical > .slider'
    )
    if (slider) {
      slider.style.backgroundColor = token.colorTextQuaternary
    }
    this.scrollSubscription = list.onDidScroll(() => {
      this.rows.publish()
      if (list.renderHeight > 0) {
        this.props.onScroll?.(list.scrollTop, list.renderHeight)
      }
    })
    this.updateList()
    if (typeof ResizeObserver !== 'undefined') {
      this.observer = new ResizeObserver(this.layout)
      this.observer.observe(host)
    }
  }

  public componentDidUpdate(prev: IMonacoListProps) {
    const { setScrollTop, scrollToRow } = this.props
    if (setScrollTop !== undefined && prev.setScrollTop !== setScrollTop) {
      this.pendingScrollTop = setScrollTop
    }
    if (scrollToRow !== undefined && scrollToRow !== prev.scrollToRow) {
      this.pendingReveal = true
    }
    this.updateList(prev)
  }

  private updateList(prev?: IMonacoListProps) {
    const list = this.widget!
    const { id, role, label, tabIndex, rowHeight, rowCount } = this.props
    const root = list.getHTMLElement()
    root.tabIndex = tabIndex
    root.role = role ?? 'listbox'
    if (id) {
      root.id = id
    } else {
      root.removeAttribute('id')
    }
    if (label !== prev?.label) {
      list.ariaLabel = label ?? ''
    }

    // Heights are the only model data Monaco needs. A filter or selection
    // change redraws the portals without rebuilding a fixed-height history.
    let start = Math.min(list.length, rowCount)
    if (typeof rowHeight === 'number') {
      if (rowHeight !== prev?.rowHeight) {
        start = 0
      }
    } else {
      for (let index = 0; index < start; index++) {
        if (rowHeight({ index }) !== list.element(index)) {
          start = index
          break
        }
      }
    }
    if (!prev || start < rowCount || start < list.length) {
      const heights = Array.from({ length: rowCount - start }, (_, offset) =>
        typeof rowHeight === 'number'
          ? rowHeight
          : rowHeight({ index: start + offset })
      )
      list.splice(start, list.length - start, heights)
      this.layout()
    } else {
      this.restoreScroll()
    }
  }

  private layout = () => {
    const host = this.host.current
    if (host && this.widget) {
      const height = host.offsetHeight
      const { scrollToRow } = this.props
      // A shorter viewport can clip the target. Respect manual scrolling away.
      if (
        scrollToRow !== undefined &&
        height < this.widget.renderHeight &&
        this.rows.getSnapshot().some(([index]) => index === scrollToRow)
      ) {
        this.pendingReveal = true
      }
      this.widget.layout(height, host.offsetWidth)
      this.restoreScroll()
      this.rows.publish()
    }
  }

  private restoreScroll() {
    const list = this.widget
    if (!list?.length || !list.renderHeight) {
      return
    }
    if (this.pendingScrollTop !== undefined) {
      list.scrollTop = this.pendingScrollTop
      this.pendingScrollTop = undefined
    } else if (this.initial || this.pendingReveal) {
      const index = this.props.scrollToRow ?? this.props.initialSelection
      if (index !== undefined) {
        this.reveal(index)
      }
    }
    this.initial = false
    this.pendingReveal = false
  }

  public componentWillUnmount() {
    this.observer?.disconnect()
    this.unregister?.()
    this.scrollSubscription?.dispose()
    this.widget?.dispose()
    this.widget = undefined
  }

  public render() {
    return (
      <div
        ref={this.host}
        className="monaco-list-host"
        style={{ height: '100%' }}
        onKeyDown={this.props.onKeyDown}
      >
        <RowPortals
          rows={this.rows}
          rowCount={this.props.rowCount}
          rowRenderer={this.props.rowRenderer}
        />
      </div>
    )
  }
}

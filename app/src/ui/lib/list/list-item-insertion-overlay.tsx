import classNames from 'classnames'
import * as React from 'react'
import { dragAndDropManager } from '../../../lib/drag-and-drop-manager'
import { DragData, DragType, DropTargetType } from '../../../models/drag-drop'
import { desktopToken as token } from '../antd-theme'
import { RowIndexPath } from './list-row-index-path'

export enum InsertionFeedbackType {
  None,
  Top,
  Bottom,
}

interface IListItemInsertionOverlayProps {
  readonly children: React.ReactNode
  readonly onDropDataInsertion?: (
    insertionIndex: RowIndexPath,
    data: DragData
  ) => void
  readonly canDropDataInsertion?: (row: number, data: DragData) => boolean
  readonly itemIndex: RowIndexPath
  readonly dragType: DragType
  readonly forcedFeedbackType: InsertionFeedbackType
  readonly isKeyboardInsertion?: boolean
  readonly isLastRow?: boolean
}

function subscribeToDrag(onChange: () => void) {
  const start = dragAndDropManager.onDragStarted(onChange)
  const end = dragAndDropManager.onDragEnded(onChange)
  const change = dragAndDropManager.onDropTargetChanged(onChange)
  return () => {
    start.dispose()
    end.dispose()
    change.dispose()
  }
}

/** Keep the indicator centered on the gap, inside the list at either end. */
function InsertionIndicator({ top, edge }: { top: boolean; edge: boolean }) {
  const diameter = token.sizeXS
  const thickness = token.lineWidthBold
  const [atViewportEdge, setAtViewportEdge] = React.useState(false)
  const measureEdge = React.useCallback(
    (element: HTMLDivElement | null) => {
      const row = element?.closest('.monaco-list-row')
      if (row) {
        setAtViewportEdge(
          (top ? row.previousElementSibling : row.nextElementSibling) === null
        )
      }
    },
    [top]
  )
  const inset = edge || atViewportEdge
  return (
    <div
      ref={measureEdge}
      className={classNames('list-item-insertion-indicator', {
        top,
        bottom: !top,
      })}
      style={{
        position: 'absolute',
        [top ? 'top' : 'bottom']: inset ? 0 : -thickness / 2,
        insetInline: token.marginXXS,
        height: thickness,
        background: token.colorPrimary,
        borderRadius: token.borderRadiusSM,
        pointerEvents: 'none',
        zIndex: 1,
      }}
    >
      <div
        className="list-insertion-marker"
        style={{
          position: 'absolute',
          [top ? 'top' : 'bottom']: inset ? 0 : (thickness - diameter) / 2,
          width: diameter,
          height: diameter,
          boxSizing: 'border-box',
          borderRadius: '50%',
          border: `${thickness}px solid ${token.colorPrimary}`,
          background: token.colorBgContainer,
        }}
      />
    </div>
  )
}

/** The edges of each row reorder items. Its middle remains a separate target. */
export function ListItemInsertionOverlay({
  children,
  dragType,
  itemIndex,
  forcedFeedbackType,
  isKeyboardInsertion,
  isLastRow,
  canDropDataInsertion,
  onDropDataInsertion,
}: IListItemInsertionOverlayProps) {
  // Two neighboring edges insert at the same index. Keep their identities
  // distinct so the hovered row can draw the gap even when its neighbor is
  // outside Monaco's rendered range.
  const { section, row } = itemIndex
  const [before, after] = React.useMemo(
    () => [
      { section, row },
      { section, row: row + 1 },
    ],
    [section, row]
  )
  const hovered = React.useSyncExternalStore(subscribeToDrag, () => {
    if (!dragAndDropManager.isDragOfTypeInProgress(dragType)) {
      return null
    }
    const target = dragAndDropManager.dropTarget
    if (target?.type === DropTargetType.ListInsertionPoint) {
      if (target.index === before) {
        return InsertionFeedbackType.Top
      }
      if (target.index === after) {
        return InsertionFeedbackType.Bottom
      }
    }
    return InsertionFeedbackType.None
  })
  const dragging = hovered !== null

  React.useLayoutEffect(
    () => () => {
      // Recycling a row can remove it without dispatching mouseleave.
      const target = dragAndDropManager.dropTarget
      if (
        target?.type === DropTargetType.ListInsertionPoint &&
        (target.index === before || target.index === after)
      ) {
        dragAndDropManager.emitLeaveDropTarget()
      }
    },
    [before, after]
  )

  function renderEdge(
    side: InsertionFeedbackType.Top | InsertionFeedbackType.Bottom
  ) {
    const top = side === InsertionFeedbackType.Top
    const index = top ? before : after
    const indicator = (
      <InsertionIndicator
        top={top}
        edge={top ? itemIndex.row === 0 : isLastRow === true}
      />
    )
    if (isKeyboardInsertion) {
      return forcedFeedbackType === side ? indicator : null
    }
    if (!dragging) {
      return null
    }

    function getDropData() {
      const data = dragAndDropManager.dragData
      return data !== null &&
        dragAndDropManager.isDragOfTypeInProgress(dragType) &&
        canDropDataInsertion?.(index.row, data) !== false
        ? data
        : null
    }

    function enter() {
      const data = getDropData()
      if (data !== null) {
        dragAndDropManager.emitEnterDropTarget({
          type: DropTargetType.ListInsertionPoint,
          data,
          index,
        })
      }
    }

    function leave() {
      const target = dragAndDropManager.dropTarget
      if (
        target?.type === DropTargetType.ListInsertionPoint &&
        target.index === index
      ) {
        dragAndDropManager.emitLeaveDropTarget()
      }
    }

    function drop(event: React.MouseEvent) {
      if (event.button !== 0) {
        return
      }
      // Use the edge receiving mouseup, even if React hasn't painted hover yet.
      const data = getDropData()
      if (data !== null) {
        onDropDataInsertion?.(index, data)
      }
      dragAndDropManager.emitLeaveDropTarget()
    }

    return (
      <>
        <div
          className={classNames('list-insertion-point', { top, bottom: !top })}
          style={{
            position: 'absolute',
            [top ? 'top' : 'bottom']: 0,
            insetInline: 0,
            height: '30%',
            zIndex: 1,
            cursor: 'grabbing',
          }}
          onMouseEnter={enter}
          onMouseLeave={leave}
          onMouseUp={drop}
        />
        {hovered === side && indicator}
      </>
    )
  }

  return (
    <div
      className="list-item-insertion-overlay"
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
      }}
    >
      {renderEdge(InsertionFeedbackType.Top)}
      {children}
      {renderEdge(InsertionFeedbackType.Bottom)}
    </div>
  )
}

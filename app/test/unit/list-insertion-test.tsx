import assert from 'node:assert/strict'
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, it } from 'node:test'
import { dragAndDropManager } from '../../src/lib/drag-and-drop-manager'
import { DragType, DropTargetType } from '../../src/models/drag-drop'
import { List } from '../../src/ui/lib/list/list'
import {
  InsertionFeedbackType,
  ListItemInsertionOverlay,
} from '../../src/ui/lib/list/list-item-insertion-overlay'

describe('commit insertion feedback', () => {
  afterEach(() => {
    cleanup()
    dragAndDropManager.dragEnded(undefined)
  })

  function startDrag() {
    act(() => {
      dragAndDropManager.setDragData({ type: DragType.Commit, commits: [] })
      dragAndDropManager.dragStarted()
    })
  }

  function renderRows() {
    const drops: number[] = []
    const { container } = render(
      <>
        {[0, 1, 2].map(row => (
          <ListItemInsertionOverlay
            key={row}
            itemIndex={{ section: 0, row }}
            isLastRow={row === 2}
            dragType={DragType.Commit}
            forcedFeedbackType={InsertionFeedbackType.None}
            canDropDataInsertion={index => index > 1}
            onDropDataInsertion={index => drops.push(index.row)}
          >
            {row}
          </ListItemInsertionOverlay>
        ))}
      </>
    )
    return { container, drops }
  }

  it('keeps the displayed gap and the actual drop in sync on either edge', () => {
    const { container, drops } = renderRows()
    startDrag()
    const bottom = container.querySelectorAll('.list-insertion-point.bottom')
    const top = container.querySelectorAll('.list-insertion-point.top')
    for (const edge of [bottom[1], top[2]]) {
      fireEvent.mouseEnter(edge)
      const target = dragAndDropManager.dropTarget
      assert.equal(target?.type, DropTargetType.ListInsertionPoint)
      assert.equal(target.index.row, 2)
      assert.equal(
        container.querySelectorAll('.list-item-insertion-indicator').length,
        1
      )
      fireEvent.mouseLeave(edge)
    }

    fireEvent.mouseUp(bottom[2])
    assert.deepEqual(drops, [3])
  })

  it('suppresses unchanged drops and clears the target on cancellation', () => {
    const { container, drops } = renderRows()
    startDrag()
    const bottom = container.querySelectorAll('.list-insertion-point.bottom')
    fireEvent.mouseEnter(bottom[0])
    fireEvent.mouseUp(bottom[0])
    assert.equal(dragAndDropManager.dropTarget, null)
    assert.deepEqual(drops, [])
    fireEvent.mouseEnter(bottom[2])
    assert.ok(container.querySelector('.list-item-insertion-indicator.bottom'))
    act(() => dragAndDropManager.dragEnded(undefined))
    assert.equal(dragAndDropManager.dragData, null)
    assert.equal(dragAndDropManager.dropTarget, null)
    startDrag()
    assert.equal(
      container.querySelector('.list-item-insertion-indicator'),
      null
    )
  })

  it('draws the bottom gap on the last mounted row and clears it on recycling', t => {
    t.mock.getter(HTMLElement.prototype, 'offsetWidth', () => 320)
    t.mock.getter(HTMLElement.prototype, 'offsetHeight', () => 120)
    const drops: number[] = []
    const { container } = render(
      <List
        selectedRows={[]}
        rowCount={500}
        rowHeight={30}
        rowRenderer={index => <span>{index}</span>}
        insertionDragType={DragType.Commit}
        onDropDataInsertion={index => drops.push(index)}
      />
    )
    startDrag()
    const bottom = container.querySelectorAll('.list-insertion-point.bottom')
    assert.equal(bottom.length, 4)
    fireEvent.mouseEnter(bottom[3])
    const indicator = container.querySelector<HTMLElement>(
      '.list-item-insertion-indicator.bottom'
    )
    assert.ok(indicator)
    assert.equal(
      indicator.closest('.monaco-list-row')?.getAttribute('data-index'),
      '3'
    )
    assert.equal(indicator.style.bottom, '0px')
    fireEvent.mouseUp(bottom[3])
    assert.deepEqual(drops, [4])

    fireEvent.mouseEnter(bottom[3])
    assert.ok(dragAndDropManager.dropTarget)
    const scrollable = container.querySelector('.monaco-scrollable-element')
    assert.ok(scrollable)
    fireEvent.wheel(scrollable, { deltaY: 12, deltaMode: 1 })
    assert.equal(dragAndDropManager.dropTarget, null)
    assert.equal(
      container.querySelector('.list-item-insertion-indicator'),
      null
    )
  })

  it('keeps keyboard insertion feedback independent of drag hover', () => {
    const { container } = render(
      <ListItemInsertionOverlay
        itemIndex={{ section: 0, row: 12 }}
        dragType={DragType.Commit}
        forcedFeedbackType={InsertionFeedbackType.Top}
        isKeyboardInsertion={true}
      >
        12
      </ListItemInsertionOverlay>
    )
    assert.ok(container.querySelector('.list-item-insertion-indicator.top'))
    assert.equal(container.querySelector('.list-insertion-point'), null)
  })
})

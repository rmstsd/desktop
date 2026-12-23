import { Tabs } from '@heroui/react/tabs'
import { selectOnDragHover } from '../../../src/ui/lib/tab-drag'
import assert from 'node:assert'
import { afterEach, beforeEach, describe, it } from 'node:test'

import { dragAndDropManager } from '../../../src/lib/drag-and-drop-manager'

import { fireEvent, render, screen } from '../../helpers/ui/render'
import {
  advanceTimersBy,
  enableTestTimers,
  resetTestTimers,
} from '../../helpers/ui/timers'

interface IRenderedTabBar {
  readonly clicks: ReadonlyArray<number>
}

function renderTabBar(
  props: {
    selectedIndex?: number
    type?: string
    allowDragOverSwitching?: boolean
  } = {}
): IRenderedTabBar {
  const clicks: Array<number> = []

  function onTabClicked(index: number) {
    clicks.push(index)
  }

  render(
    <Tabs
      className="desktop-tabs"
      orientation={props.type === 'vertical' ? 'vertical' : 'horizontal'}
      selectedKey={props.selectedIndex ?? 0}
      onSelectionChange={key => onTabClicked(Number(key))}
    >
      <Tabs.List className={'tab-bar ' + (props.type ?? 'tabs')}>
        <Tabs.Tab
          id={0}
          className="tab-bar-item"
          onMouseEnter={event =>
            selectOnDragHover(
              event.currentTarget,
              0,
              props.selectedIndex ?? 0,
              onTabClicked,
              props.allowDragOverSwitching ?? false
            )
          }
        >
          General
        </Tabs.Tab>
        <Tabs.Tab
          id={1}
          className="tab-bar-item"
          onMouseEnter={event =>
            selectOnDragHover(
              event.currentTarget,
              1,
              props.selectedIndex ?? 0,
              onTabClicked,
              props.allowDragOverSwitching
            )
          }
        >
          {props.type === 'switch' && (
            <Tabs.Separator className="tab-bar-separator" />
          )}
          {'Integrations'}
        </Tabs.Tab>
        <Tabs.Tab
          id={2}
          className="tab-bar-item"
          onMouseEnter={event =>
            selectOnDragHover(
              event.currentTarget,
              2,
              props.selectedIndex ?? 0,
              onTabClicked,
              props.allowDragOverSwitching
            )
          }
        >
          {props.type === 'switch' && (
            <Tabs.Separator className="tab-bar-separator" />
          )}
          {'Advanced'}
        </Tabs.Tab>
      </Tabs.List>
    </Tabs>
  )

  return { clicks }
}

describe('TabBar', () => {
  beforeEach(() => {
    enableTestTimers(['setTimeout'])
  })

  afterEach(() => {
    dragAndDropManager.dragEnded(undefined)
    resetTestTimers()
  })

  it('renders a tablist and marks the selected tab', () => {
    renderTabBar({ selectedIndex: 1, type: 'switch' })

    const tablist = screen.getByRole('tablist')
    const tabs = screen.getAllByRole('tab')

    assert.ok(tablist.classList.contains('tab-bar'))
    assert.equal(tabs[0].getAttribute('aria-selected'), 'false')
    assert.equal(tabs[1].getAttribute('aria-selected'), 'true')
    assert.equal(tabs[2].getAttribute('aria-selected'), 'false')
    assert.equal(tablist.querySelectorAll('.tab-bar-separator').length, 2)
  })

  it('moves focus and emits selection when navigating with the keyboard', () => {
    const { clicks } = renderTabBar()
    const tabs = screen.getAllByRole('tab')

    tabs[0].focus()
    fireEvent.keyDown(tabs[0], { key: 'ArrowRight' })

    assert.deepEqual(clicks, [1])
    assert.equal(document.activeElement, tabs[1])
  })

  it('switches tabs after hovering during a drag operation', () => {
    const { clicks } = renderTabBar({ allowDragOverSwitching: true })
    const tabs = screen.getAllByRole('tab')

    dragAndDropManager.dragStarted()
    fireEvent.mouseEnter(tabs[2])
    advanceTimersBy(500)

    assert.deepEqual(clicks, [2])
  })
})

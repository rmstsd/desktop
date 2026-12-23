import { Tabs } from '@heroui/react/tabs'
import assert from 'node:assert'
import { describe, it } from 'node:test'

import { fireEvent, render, screen } from '../../helpers/ui/render'

function renderTabs(type = 'tabs') {
  const selections = new Array<number>()
  render(
    <Tabs
      className="desktop-tabs"
      orientation={type === 'vertical' ? 'vertical' : 'horizontal'}
      selectedKey={1}
      onSelectionChange={key => (index => selections.push(index))(Number(key))}
    >
      <Tabs.List className={'tab-bar ' + (type ?? 'tabs')}>
        <Tabs.Tab id={0} className="tab-bar-item">
          General
        </Tabs.Tab>
        <Tabs.Tab id={1} className="tab-bar-item">
          {type === 'switch' && (
            <Tabs.Separator className="tab-bar-separator" />
          )}
          {'Integrations'}
        </Tabs.Tab>
        <Tabs.Tab id={2} className="tab-bar-item">
          {type === 'switch' && (
            <Tabs.Separator className="tab-bar-separator" />
          )}
          {'Advanced'}
        </Tabs.Tab>
      </Tabs.List>
    </Tabs>
  )
  const tabs = screen.getAllByRole('tab')
  return { selections, tabs }
}

describe('TabBarItem', () => {
  it('keeps just the selected tab in the tab order', () => {
    const { tabs } = renderTabs()
    assert.equal(tabs[1], screen.getByRole('tab', { selected: true }))
    assert.deepEqual(
      tabs.map(tab => tab.tabIndex),
      [-1, 0, -1]
    )
  })

  it('selects by index on click and ignores hover outside a drag', () => {
    const { tabs, selections } = renderTabs()
    fireEvent.mouseEnter(tabs[0])
    fireEvent.mouseLeave(tabs[0])
    fireEvent.click(tabs[2])
    assert.deepEqual(selections, [2])
  })

  for (const [type, previous, next] of [
    ['tabs', 'ArrowLeft', 'ArrowRight'],
    ['vertical', 'ArrowUp', 'ArrowDown'],
  ] as const) {
    it(`navigates with ${previous} and ${next}`, () => {
      const { tabs, selections } = renderTabs(type)
      tabs[1].focus()
      fireEvent.keyDown(tabs[1], { key: previous })
      assert.equal(document.activeElement, tabs[0])
      fireEvent.keyDown(tabs[0], { key: next })
      assert.equal(document.activeElement, tabs[1])
      assert.equal(selections[0], 0)
    })
  }
})

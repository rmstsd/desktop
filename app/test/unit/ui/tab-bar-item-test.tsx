import assert from 'node:assert'
import { describe, it } from 'node:test'

import { fireEvent, render, screen } from '../../helpers/ui/render'
import { TabBar, TabBarType } from '../../../src/ui/tab-bar'

function renderTabs(type = TabBarType.Tabs) {
  const selections = new Array<number>()
  render(
    <TabBar
      type={type}
      selectedIndex={1}
      onTabClicked={index => selections.push(index)}
    >
      {'General'}
      {'Integrations'}
      {'Advanced'}
    </TabBar>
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
    [TabBarType.Tabs, 'ArrowLeft', 'ArrowRight'],
    [TabBarType.Vertical, 'ArrowUp', 'ArrowDown'],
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

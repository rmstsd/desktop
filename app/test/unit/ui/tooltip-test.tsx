import assert from 'node:assert'
import { describe, it } from 'node:test'
import { Button } from '@heroui/react/button'
import { Tooltip } from '@heroui/react/tooltip'
import { ListRow } from '../../../src/ui/lib/list/list-row'
import { render, screen } from '../../helpers/ui/render'

describe('HeroUI tooltips', () => {
  it('places the hint in an overlay and cleans up on unmount', () => {
    const view = render(
      <Tooltip delay={400} isOpen>
        <Button>Fetch</Button>
        <Tooltip.Content placement="bottom">Fetch changes</Tooltip.Content>
      </Tooltip>
    )
    const hint = screen.getByRole('tooltip')
    assert.equal(hint.textContent, 'Fetch changes')
    assert.equal(view.container.contains(hint), false)
    view.unmount()
    assert.equal(screen.queryByRole('tooltip'), null)
  })

  it('does not render a tooltip until its trigger is active', () => {
    render(
      <Tooltip delay={400}>
        <Button>Push</Button>
        <Tooltip.Content>Push changes</Tooltip.Content>
      </Tooltip>
    )
    assert.equal(screen.queryByRole('tooltip'), null)
    assert.ok(screen.getByRole('button', { name: 'Push' }))
  })

  it('keeps keyboard list tooltips inside a Tooltip context', () => {
    const previousDev = __DEV__
    Object.assign(globalThis, { __DEV__: true })
    try {
      render(
        <ListRow
          sectionHasHeader={false}
          rowCount={1}
          rowIndex={{ section: 0, row: 0 }}
          inKeyboardInsertionMode={false}
          selectable={true}
          tabIndex={0}
          onRowMouseDown={() => {}}
          onRowMouseUp={() => {}}
          onRowClick={() => {}}
          onRowDoubleClick={() => {}}
          onRowKeyDown={() => {}}
          renderRowFocusTooltip={() => 'Focused row'}
          hasKeyboardFocus={true}
        >
          <span>Row</span>
        </ListRow>
      )

      assert.equal(screen.getByRole('tooltip').textContent, 'Focused row')
    } finally {
      Object.assign(globalThis, { __DEV__: previousDev })
    }
  })
})

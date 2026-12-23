import assert from 'node:assert'
import { describe, it } from 'node:test'
import { Popover } from '@heroui/react/popover'
import { render, waitFor } from '../../helpers/ui/render'

describe('Popover', () => {
  it('focuses the popover when its content has no tabbable controls', async () => {
    const view = render(
      <Popover.Content
        isOpen
        triggerRef={{ current: document.body }}
        placement="bottom"
      >
        <Popover.Dialog>Loading</Popover.Dialog>
      </Popover.Content>
    )
    const dialog = view.getByRole('dialog')
    await waitFor(() => assert.ok(document.activeElement === dialog))
  })

  it('limits its content to a valid available height', async () => {
    const anchor = document.createElement('button')
    document.body.appendChild(anchor)
    try {
      const view = render(
        <Popover.Content
          isOpen
          triggerRef={{ current: anchor }}
          placement="bottom"
          maxHeight={500}
          className="popover-content"
        >
          <Popover.Dialog>content</Popover.Dialog>
        </Popover.Content>
      )
      const content = view.baseElement.querySelector('.popover-content')
      assert.ok(content instanceof HTMLElement)
      const height = await waitFor(() => {
        const value = content.style.maxHeight
        assert.notStrictEqual(value, '')
        return value
      })
      assert.ok(parseFloat(height) >= 0 && parseFloat(height) <= 500)
    } finally {
      anchor.remove()
    }
  })
})

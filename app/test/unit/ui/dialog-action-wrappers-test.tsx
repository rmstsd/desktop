import { Modal } from '@heroui/react/modal'
import { ButtonGroup } from '@heroui/react/button-group'
import { Button } from '@heroui/react/button'
import { controlAttributes } from '../../../src/ui/lib/aria-types'
import {
  cancelOnSubmit,
  afterClick,
  interceptFormClick,
  confirmAction,
} from '../../../src/ui/dialog/form-actions'
import assert from 'node:assert'
import { describe, it } from 'node:test'

import { fireEvent, render, screen } from '../../helpers/ui/render'

describe('dialog action wrappers', () => {
  it('renders dialog content classes, children, and ref callbacks', () => {
    const refs = new Array<HTMLDivElement | null>()

    function onRef(element: HTMLDivElement | null) {
      refs.push(element)
    }

    const view = render(
      <Modal.Body className="dialog-content wide-content" ref={onRef}>
        <p>Dialog body</p>
      </Modal.Body>
    )

    const content = view.container.querySelector(
      '.dialog-content.wide-content'
    ) as HTMLDivElement | null

    assert.notEqual(content, null)
    assert.equal(content?.textContent, 'Dialog body')
    assert.equal(refs[0], content)

    view.unmount()

    assert.equal(refs[1], null)
  })

  it('renders a dialog footer wrapper around its children', () => {
    const view = render(
      <Modal.Footer className="dialog-footer">
        <span>Footer actions</span>
      </Modal.Footer>
    )

    const footer = view.container.querySelector('.dialog-footer')

    assert.notEqual(footer, null)
    assert.equal(footer?.textContent, 'Footer actions')
  })

  it('places cancel first and the primary action last on every platform', () => {
    render(
      <ButtonGroup className="button-group custom-buttons">
        <Button variant="secondary" className="button-component" type="reset">
          Dismiss
        </Button>
        <Button variant="secondary" type="button">
          Extra action
        </Button>
        <Button
          variant="primary"
          className="button-component"
          type="submit"
          {...controlAttributes({ describedby: 'apply-help' })}
        >
          Apply
        </Button>
      </ButtonGroup>
    )

    const buttonGroup = document.querySelector('.button-group.custom-buttons')
    const buttons = screen.getAllByRole('button')
    const names = buttons.map(button => button.textContent)

    assert.notEqual(buttonGroup, null)
    assert.deepEqual(names, ['Dismiss', 'Extra action', 'Apply'])
    assert.ok(buttons[0].classList.contains('button--secondary'))
    assert.ok(buttons[2].classList.contains('button--primary'))
    assert.equal(
      (screen.getByRole('button', { name: 'Apply' }) as HTMLButtonElement).type,
      'submit'
    )
    assert.equal(
      (screen.getByRole('button', { name: 'Dismiss' }) as HTMLButtonElement)
        .type,
      'reset'
    )
    assert.equal(
      screen
        .getByRole('button', { name: 'Apply' })
        .getAttribute('aria-describedby'),
      'apply-help'
    )
  })

  it('dispatches submit and reset events for destructive button groups', () => {
    const submitted = new Array<string>()
    const reset = new Array<string>()
    const okClicks = new Array<string>()
    const cancelClicks = new Array<string>()

    function onOkButtonClick() {
      okClicks.push('ok')
    }

    function onCancelButtonClick() {
      cancelClicks.push('cancel')
    }

    const view = render(
      <form
        onSubmit={event => {
          event.preventDefault()
          submitted.push('submit')
        }}
        onReset={() => reset.push('reset')}
      >
        <ButtonGroup className="button-group destructive">
          <Button
            variant="secondary"
            className="button-component"
            type="submit"
            render={interceptFormClick(
              afterClick(onCancelButtonClick, cancelOnSubmit)
            )}
          >
            Keep
          </Button>
          <Button
            variant="primary"
            className="button-component"
            type="button"
            onClick={afterClick(onOkButtonClick, confirmAction)}
          >
            Delete
          </Button>
        </ButtonGroup>
      </form>
    )

    const deleteButton = screen.getByRole('button', { name: 'Delete' })
    const keepButton = screen.getByRole('button', { name: 'Keep' })
    const group = view.container.querySelector('.button-group.destructive')

    assert.notEqual(group, null)
    assert.equal(group?.firstElementChild, keepButton)
    assert.equal(group?.lastElementChild, deleteButton)
    assert.equal((deleteButton as HTMLButtonElement).type, 'button')
    assert.equal((keepButton as HTMLButtonElement).type, 'submit')
    assert.ok(keepButton.classList.contains('button--secondary'))
    assert.ok(deleteButton.classList.contains('button--primary'))

    fireEvent.click(deleteButton)
    fireEvent.click(keepButton)

    assert.deepEqual(okClicks, ['ok'])
    assert.deepEqual(cancelClicks, ['cancel'])
    assert.deepEqual(submitted, ['submit'])
    assert.deepEqual(reset, ['reset'])
  })

  it('prevents a destructive submit on the native Enter click before keyup', () => {
    const actions = new Array<string>()
    render(
      <form
        onSubmit={event => {
          event.preventDefault()
          actions.push('submit')
        }}
        onReset={() => actions.push('reset')}
      >
        <ButtonGroup className="button-group destructive">
          <Button
            variant="secondary"
            className="button-component"
            type="submit"
            render={interceptFormClick(cancelOnSubmit)}
          >
            Keep
          </Button>
          <Button
            variant="primary"
            className="button-component"
            type="button"
            onClick={confirmAction}
          >
            确定
          </Button>
        </ButtonGroup>
      </form>
    )

    const cancel = screen.getByRole('button', { name: 'Keep' })
    cancel.focus()
    fireEvent.keyDown(cancel, { key: 'Enter' })
    fireEvent.click(cancel)
    fireEvent.keyUp(cancel, { key: 'Enter' })
    assert.deepEqual(actions, ['reset'])
  })
})

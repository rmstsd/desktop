import { ModalHost } from '../../../src/ui/window/modal-host'
import { Modal } from '@heroui/react/modal'
import { Form } from '@heroui/react/form'
import { Fieldset } from '@heroui/react/fieldset'
import { Octicon } from '../../../src/ui/octicons'
import { x as closeIcon } from '../../../src/ui/octicons/octicons.generated'

import { Button } from '@heroui/react/button'
import assert from 'node:assert'
import { afterEach, beforeEach, describe, it } from 'node:test'

import { DialogStackContext } from '../../../src/ui/window/modal-host'
import { render, screen } from '../../helpers/ui/render'

const showModalDescriptor = Object.getOwnPropertyDescriptor(
  HTMLDialogElement.prototype,
  'showModal'
)
const closeDescriptor = Object.getOwnPropertyDescriptor(
  HTMLDialogElement.prototype,
  'close'
)
let restoreIpcSend: (() => void) | null = null

describe('Dialog focus', () => {
  beforeEach(async () => {
    const electron = await import('electron')
    const previousSend = electron.ipcRenderer.send
    electron.ipcRenderer.send = () => {}
    restoreIpcSend = () => {
      electron.ipcRenderer.send = previousSend
      restoreIpcSend = null
    }

    HTMLDialogElement.prototype.showModal = function () {
      this.open = true
      this.focus()
    }
    HTMLDialogElement.prototype.close = function () {
      this.open = false
    }
  })

  afterEach(() => {
    restoreIpcSend?.()

    if (showModalDescriptor === undefined) {
      Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal')
    } else {
      Object.defineProperty(
        HTMLDialogElement.prototype,
        'showModal',
        showModalDescriptor
      )
    }

    if (closeDescriptor === undefined) {
      Reflect.deleteProperty(HTMLDialogElement.prototype, 'close')
    } else {
      Object.defineProperty(
        HTMLDialogElement.prototype,
        'close',
        closeDescriptor
      )
    }
  })

  it('preserves fields while busy and gives the primary action initial focus', () => {
    const dialog = (busy: boolean) => (
      <DialogStackContext.Provider value={{ isTopMost: true }}>
        <ModalHost>
          {({ headingId, dismiss, submit }) => (
            <>
              <Modal.Header className="dialog-header">
                <Modal.Heading level={1} id={headingId}>
                  Publish
                </Modal.Heading>
                <Button
                  variant="ghost"
                  size="sm"
                  className="close"
                  onPress={dismiss}
                >
                  <span className="sr-only">关闭</span>
                  <Octicon symbol={closeIcon} />
                </Button>
              </Modal.Header>
              <Form onSubmit={submit} onReset={dismiss}>
                <Fieldset
                  render={props => <fieldset {...props} disabled={busy} />}
                >
                  <Button
                    variant="secondary"
                    className="button-component"
                    type="reset"
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="primary"
                    className="button-component"
                    type="submit"
                  >
                    Publish
                  </Button>
                </Fieldset>
              </Form>
            </>
          )}
        </ModalHost>
      </DialogStackContext.Provider>
    )
    const view = render(dialog(false))
    const primary = screen.getByRole('button', { name: 'Publish' })
    assert.ok(document.activeElement === primary)
    view.rerender(dialog(true))
    assert.ok(primary.matches(':disabled'))
    view.rerender(dialog(false))
    assert.equal(screen.getByRole('button', { name: 'Publish' }), primary)
    assert.ok(!primary.matches(':disabled'))
    view.unmount()
  })

  it('does not restore focus to the dialog element', () => {
    const renderDialog = (isTopMost: boolean) => (
      <DialogStackContext.Provider value={{ isTopMost }}>
        <ModalHost>
          {({ headingId, dismiss, submit }) => (
            <>
              <Modal.Header className="dialog-header">
                <Modal.Heading level={1} id={headingId}>
                  Configure provider
                </Modal.Heading>
                <Button
                  variant="ghost"
                  size="sm"
                  className="close"
                  onPress={dismiss}
                >
                  <span className="sr-only">关闭</span>
                  <Octicon symbol={closeIcon} />
                </Button>
              </Modal.Header>
              <Form onSubmit={submit} onReset={dismiss}>
                <Fieldset>
                  <button>First action</button>
                  <button>Open nested dialog</button>
                </Fieldset>
              </Form>
            </>
          )}
        </ModalHost>
      </DialogStackContext.Provider>
    )

    const view = render(renderDialog(true))
    const dialog = screen.getByRole('dialog')
    const trigger = screen.getByRole('button', {
      name: 'Open nested dialog',
    })

    trigger.focus()
    dialog.focus()

    view.rerender(renderDialog(false))
    view.rerender(renderDialog(true))

    assert.strictEqual(document.activeElement, trigger)
    view.unmount()
  })

  it('falls back when the previously focused element cannot be focused', () => {
    const renderDialog = (isTopMost: boolean, triggerDisabled: boolean) => (
      <DialogStackContext.Provider value={{ isTopMost }}>
        <ModalHost>
          {({ headingId, dismiss, submit }) => (
            <>
              <Modal.Header className="dialog-header">
                <Modal.Heading level={1} id={headingId}>
                  Configure provider
                </Modal.Heading>
                <Button
                  variant="ghost"
                  size="sm"
                  className="close"
                  onPress={dismiss}
                >
                  <span className="sr-only">关闭</span>
                  <Octicon symbol={closeIcon} />
                </Button>
              </Modal.Header>
              <Form onSubmit={submit} onReset={dismiss}>
                <Fieldset>
                  <button>First action</button>
                  <button disabled={triggerDisabled}>Open nested dialog</button>
                </Fieldset>
              </Form>
            </>
          )}
        </ModalHost>
      </DialogStackContext.Provider>
    )

    const view = render(renderDialog(true, false))
    try {
      const firstAction = screen.getByRole('button', { name: 'First action' })
      const trigger = screen.getByRole('button', {
        name: 'Open nested dialog',
      })

      trigger.focus()

      view.rerender(renderDialog(false, true))
      view.rerender(renderDialog(true, true))

      assert.strictEqual(document.activeElement, firstAction)
    } finally {
      view.unmount()
    }
  })

  it('restores initial focus when dialog contents change while nested', () => {
    const renderDialog = (isTopMost: boolean, showNewFirstAction: boolean) => (
      <DialogStackContext.Provider value={{ isTopMost }}>
        <ModalHost>
          {({ headingId, dismiss, submit }) => (
            <>
              <Modal.Header className="dialog-header">
                <Modal.Heading level={1} id={headingId}>
                  Configure provider
                </Modal.Heading>
                <Button
                  variant="ghost"
                  size="sm"
                  className="close"
                  onPress={dismiss}
                >
                  <span className="sr-only">关闭</span>
                  <Octicon symbol={closeIcon} />
                </Button>
              </Modal.Header>
              <Form onSubmit={submit} onReset={dismiss}>
                <Fieldset>
                  {showNewFirstAction ? (
                    <button>New first action</button>
                  ) : null}
                  <button>Open nested dialog</button>
                </Fieldset>
              </Form>
            </>
          )}
        </ModalHost>
      </DialogStackContext.Provider>
    )

    const view = render(renderDialog(true, false))
    try {
      const trigger = screen.getByRole('button', {
        name: 'Open nested dialog',
      })

      assert.strictEqual(document.activeElement, trigger)

      view.rerender(renderDialog(false, true))
      view.rerender(renderDialog(true, true))

      assert.strictEqual(document.activeElement, trigger)
    } finally {
      view.unmount()
    }
  })
})

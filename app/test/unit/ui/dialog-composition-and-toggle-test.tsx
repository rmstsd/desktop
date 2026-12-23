import { ToggleButton } from '@heroui/react/toggle-button'
import { Button } from '@heroui/react/button'
import { Modal } from '@heroui/react/modal'
import { x as xIcon } from '../../../src/ui/octicons/octicons.generated'
import { Octicon } from '../../../src/ui/octicons'
import { Spinner } from '@heroui/react/spinner'
import { ButtonGroup } from '@heroui/react/button-group'
import assert from 'node:assert'
import { describe, it } from 'node:test'

import { fireEvent, render, screen } from '../../helpers/ui/render'

describe('dialog composition and toggle components', () => {
  it('renders call-to-action content and invokes the action callback', () => {
    let actionCount = 0

    function onAction() {
      actionCount++
    }

    const view = render(
      <div className="row-component call-to-action">
        无法连接到远程仓库。
        <Button
          variant="primary"
          className="button-component action-button retry-now"
          onPress={onAction}
        >
          重试
        </Button>
      </div>
    )

    const row = view.container.querySelector('.row-component.call-to-action')
    const button = screen.getByRole('button', { name: '重试' })

    assert.notEqual(row, null)
    assert.ok(screen.getByText('无法连接到远程仓库。'))
    assert.ok(button.classList.contains('action-button'))
    assert.ok(button.classList.contains('button--primary'))
    assert.ok(button.classList.contains('retry-now'))

    fireEvent.click(button)

    assert.equal(actionCount, 1)
  })

  it('renders dialog header title, accessory, spinner, and close button behavior', () => {
    let closed = 0

    function onCloseButtonClick() {
      closed++
    }

    function renderAccessory() {
      return <span data-testid="header-accessory">附加内容</span>
    }

    const view = render(
      <Modal.Header className="dialog-header">
        <h1 id="rename-branch-title">重命名分支</h1>
        {renderAccessory?.()}
        {true && <Spinner className="icon" size="sm" />}
        <Button
          variant="ghost"
          size="sm"
          className="close"
          onPress={onCloseButtonClick}
        >
          <span className="sr-only">关闭</span>
          <Octicon symbol={xIcon} />
        </Button>
      </Modal.Header>
    )

    const title = view.container.querySelector('h1#rename-branch-title')
    const spinner = screen.getByRole('status')
    const closeButton = screen.getByRole('button', { name: '关闭' })

    assert.equal(title?.textContent, '重命名分支')
    assert.notEqual(spinner, null)
    assert.ok(screen.getByTestId('header-accessory'))

    fireEvent.click(closeButton)

    assert.equal(closed, 1)

    view.rerender(
      <Modal.Header className="dialog-header">
        <h1>重命名分支</h1>
        {false && (
          <Button variant="ghost" size="sm" className="close">
            <span className="sr-only">关闭</span>
            <Octicon symbol={xIcon} />
          </Button>
        )}
      </Modal.Header>
    )

    assert.equal(screen.queryByRole('button', { name: '关闭' }), null)
  })

  it('renders a default dialog footer with a single submit button', () => {
    const view = render(
      <Modal.Footer className="dialog-footer">
        <ButtonGroup className="button-group">
          <Button
            variant="primary"
            className="button-component"
            type="submit"
            isDisabled
          >
            应用
          </Button>
        </ButtonGroup>
      </Modal.Footer>
    )

    const footer = view.container.querySelector('.dialog-footer')
    const buttonGroup = view.container.querySelector('.button-group')
    const button = screen.getByRole('button', { name: '应用' })

    assert.notEqual(footer, null)
    assert.notEqual(buttonGroup, null)
    assert.equal(button.getAttribute('type'), 'submit')
    assert.equal(button.hasAttribute('disabled'), true)
    assert.equal(screen.queryByRole('button', { name: '取消' }), null)
  })

  it('toggles unchecked and checked state for uncontrolled toggle buttons', () => {
    const toggledStates = new Array<boolean>()

    function onToggle(checked: boolean) {
      toggledStates.push(checked)
    }

    render(
      <>
        <ToggleButton
          className={({ isSelected }) =>
            isSelected
              ? 'button-component checked'
              : 'button-component unchecked'
          }
          onChange={onToggle}
        >
          切换空白字符显示
        </ToggleButton>
        <ToggleButton
          isSelected
          className={({ isSelected }) =>
            isSelected
              ? 'button-component checked'
              : 'button-component unchecked'
          }
        >
          保持选中
        </ToggleButton>
      </>
    )

    const toggle = screen.getByRole('button', { name: '切换空白字符显示' })
    const controlled = screen.getByRole('button', { name: '保持选中' })

    assert.ok(toggle.classList.contains('unchecked'))
    assert.ok(controlled.classList.contains('checked'))

    fireEvent.click(toggle)
    assert.ok(toggle.classList.contains('checked'))

    fireEvent.click(toggle)
    assert.ok(toggle.classList.contains('unchecked'))
    assert.deepEqual(toggledStates, [true, false])
  })
})

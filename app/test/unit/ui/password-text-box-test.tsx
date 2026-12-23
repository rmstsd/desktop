import * as React from 'react'
import { Label } from '@heroui/react/label'
import { showEditMenu } from '../../../src/ui/lib/edit-menu'
import { TextField } from '@heroui/react/textfield'
import { Input } from '@heroui/react/input'
import { Tooltip } from '@heroui/react/tooltip'
import { ToggleButton } from '@heroui/react/toggle-button'
import { eye, eyeClosed } from '../../../src/ui/octicons/octicons.generated'
import { Octicon } from '../../../src/ui/octicons'
import assert from 'node:assert'
import { describe, it } from 'node:test'

import { fireEvent, render, screen } from '../../helpers/ui/render'

describe('PasswordTextBox', () => {
  it('toggles password visibility, keeps focus on the input, and forwards value changes', () => {
    const changedValues: Array<string> = []

    function onValueChanged(value: string) {
      changedValues.push(value)
    }

    function PasswordField() {
      const [showPassword, setShowPassword] = React.useState(false)
      return (
        <div className="password-text-box">
          <TextField
            className="text-box-component"
            type={showPassword ? 'text' : 'password'}
            onChange={onValueChanged}
            value="hunter2"
          >
            <Label>Password</Label>
            <Input spellCheck={false} onContextMenu={showEditMenu} />
          </TextField>
          <Tooltip delay={400}>
            <ToggleButton
              className="button-component"
              onChange={setShowPassword}
              onPress={event =>
                event.target.parentElement?.querySelector('input')?.focus()
              }
            >
              {({ isSelected }) => (
                <>
                  <span className="sr-only">显示或隐藏密码</span>
                  <Octicon symbol={isSelected ? eye : eyeClosed} />
                </>
              )}
            </ToggleButton>
            <Tooltip.Content>显示或隐藏密码</Tooltip.Content>
          </Tooltip>
        </div>
      )
    }
    render(<PasswordField />)
    const input = screen.getByLabelText('Password') as HTMLInputElement
    const toggle = screen.getByRole('button', {
      name: '显示或隐藏密码',
    })

    assert.equal(input.type, 'password')
    assert.equal(toggle.getAttribute('aria-pressed'), 'false')

    fireEvent.change(input, { target: { value: 'hunter22' } })

    assert.deepEqual(changedValues, ['hunter22'])

    input.focus()
    assert.equal(document.activeElement, input)

    fireEvent.click(toggle)

    assert.equal(input.type, 'text')
    assert.equal(toggle.getAttribute('aria-pressed'), 'true')
    assert.equal(document.activeElement, input)

    fireEvent.click(toggle)

    assert.equal(input.type, 'password')
    assert.equal(toggle.getAttribute('aria-pressed'), 'false')
    assert.equal(document.activeElement, input)
  })
})

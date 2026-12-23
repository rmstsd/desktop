import { SearchField } from '@heroui/react/search-field'
import { Label } from '@heroui/react/label'
import { showEditMenu } from '../../../src/ui/lib/edit-menu'
import { TextField } from '@heroui/react/textfield'
import { Input } from '@heroui/react/input'
import { controlAttributes } from '../../../src/ui/lib/aria-types'
import { Octicon } from '../../../src/ui/octicons'
import assert from 'node:assert'
import { describe, it } from 'node:test'
import * as React from 'react'

import * as octicons from '../../../src/ui/octicons/octicons.generated'

import { fireEvent, render, screen } from '../../helpers/ui/render'

describe('HeroUI input fields', () => {
  it('renders textbox labels, prefixed icons, and forwards focus or blur, key, change, and enter callbacks', () => {
    const changedValues: Array<string> = []
    const keyEvents: Array<string> = []
    const enterValues: Array<string> = []
    const blurValues: Array<string> = []
    let focusCount = 0

    function onValueChanged(value: string) {
      changedValues.push(value)
    }

    function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
      keyEvents.push(event.key)
    }

    function onEnterPressed(value: string) {
      enterValues.push(value)
    }

    function onFocus() {
      focusCount++
    }

    function onBlur(value: string) {
      blurValues.push(value)
    }

    const view = render(
      <TextField
        className="text-box-component display-prefixed-icon"
        onChange={onValueChanged}
        defaultValue="main"
        {...controlAttributes({ describedby: 'branch-help' })}
      >
        <Label>Branch name</Label>
        <Octicon symbol={octicons.search} className="prefixed-icon" />
        <Input
          onFocus={onFocus}
          onBlur={event => onBlur(event.currentTarget.value)}
          spellCheck={false}
          onKeyDown={event => {
            if (event.key === 'Enter' && event.currentTarget.value) {
              onEnterPressed(event.currentTarget.value)
            }
            onKeyDown(event)
          }}
          onContextMenu={showEditMenu}
        />
      </TextField>
    )

    const input = screen.getByRole('textbox', {
      name: 'Branch name',
    }) as HTMLInputElement

    assert.equal(input.value, 'main')
    assert.equal(input.getAttribute('aria-describedby'), 'branch-help')
    assert.notEqual(
      view.container.querySelector('.prefixed-icon.octicon'),
      null
    )
    assert.ok(
      view.container
        .querySelector('.text-box-component')
        ?.classList.contains('display-prefixed-icon')
    )

    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: 'release' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    fireEvent.blur(input, { target: { value: 'release' } })

    assert.equal(focusCount, 1)
    assert.deepEqual(changedValues, ['release'])
    assert.deepEqual(keyEvents, ['Enter'])
    assert.deepEqual(enterValues, ['release'])
    assert.deepEqual(blurValues, ['release'])
  })

  it('clears search text through the clear button and announces that the input was cleared', () => {
    const changedValues: Array<string> = []
    let clearedCount = 0

    function onValueChanged(value: string) {
      changedValues.push(value)
    }

    function onSearchCleared() {
      clearedCount++
    }

    const view = render(
      <SearchField
        className="text-box-component display-clear-button"
        onChange={onValueChanged}
        onClear={onSearchCleared}
        defaultValue="topic"
      >
        <Label>Filter branches</Label>
        <SearchField.Group>
          <SearchField.Input />
          <SearchField.ClearButton {...controlAttributes({ label: '清空' })} />
        </SearchField.Group>
      </SearchField>
    )

    const input = screen.getByRole('searchbox', {
      name: 'Filter branches',
    }) as HTMLInputElement
    const clearButton = screen.getByRole('button', { name: '清空' })

    fireEvent.click(clearButton)

    assert.equal(input.value, '')
    assert.ok(document.activeElement === input)
    assert.deepEqual(changedValues, [''])
    assert.equal(clearedCount, 1)
    assert.equal(view.container.querySelector('input')?.value, '')
  })

  it('clears or blurs search inputs when escape is pressed', () => {
    const changedValues: Array<string> = []
    const blurValues: Array<string> = []

    function onValueChanged(value: string) {
      changedValues.push(value)
    }

    function onBlur(value: string) {
      blurValues.push(value)
    }

    const view = render(
      <SearchField
        onChange={onValueChanged}
        onBlur={event => onBlur(event.currentTarget.value)}
        defaultValue="feature"
      >
        <Label>Search branches</Label>
        <SearchField.Group>
          <SearchField.Input
            onKeyDown={event => {
              if (event.key === 'Escape' && !event.currentTarget.value) {
                event.currentTarget.blur()
              }
            }}
          />
        </SearchField.Group>
      </SearchField>
    )

    const input = screen.getByRole('searchbox', {
      name: 'Search branches',
    }) as HTMLInputElement

    fireEvent.keyDown(input, { key: 'Escape' })

    assert.equal(input.value, '')
    assert.deepEqual(changedValues, [''])

    input.focus()
    assert.ok(document.activeElement === input)

    fireEvent.keyDown(input, { key: 'Escape' })

    assert.ok(document.activeElement === document.body)
    assert.deepEqual(blurValues, [''])
  })
})

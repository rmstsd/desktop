import { Description } from '@heroui/react/description'
import { Octicon } from '../../../src/ui/octicons'
import {
  alert as warningIcon,
  stop as errorIcon,
} from '../../../src/ui/octicons/octicons.generated'
import { AriaLiveContainer } from '../../../src/ui/accessibility/aria-live-container'
import { Label } from '@heroui/react/label'
import { showEditMenu } from '../../../src/ui/lib/edit-menu'
import { TextArea } from '@heroui/react/textarea'
import { controlAttributes } from '../../../src/ui/lib/aria-types'
import assert from 'node:assert'
import { describe, it } from 'node:test'
import * as React from 'react'

import { fireEvent, render, screen } from '../../helpers/ui/render'

describe('input description and textarea surfaces', () => {
  it('renders caption, warning, and error variants with the expected semantics', () => {
    const view = render(
      <>
        <Description
          id="caption-id"
          className="input-description input-description-caption"
        >
          <span className="input-description-content">
            Optional description.
          </span>
        </Description>
        <Description
          id="warning-id"
          className="input-description input-description-warning"
        >
          <Octicon symbol={warningIcon} />
          <span className="input-description-content">
            This may be visible to your team.
          </span>
        </Description>
        <Description
          id="error-id"
          className="input-description input-description-error"
          role="alert"
        >
          <Octicon symbol={errorIcon} />
          <span className="input-description-content">
            A value is required.
          </span>
        </Description>
      </>
    )

    const caption = view.container.querySelector(
      '#caption-id.input-description-caption'
    )
    const warning = view.container.querySelector(
      '#warning-id.input-description-warning'
    )
    const error = screen.getByRole('alert')

    assert.notEqual(caption, null)
    assert.equal(caption?.querySelector('svg.octicon'), null)
    assert.notEqual(warning?.querySelector('svg.octicon'), null)
    assert.ok(error.classList.contains('input-description-error'))
    assert.ok(view.container.textContent?.includes('Optional description.'))
    assert.ok(
      view.container.textContent?.includes('This may be visible to your team.')
    )
  })

  it('renders an aria-live helper for tracked warning and error messages', () => {
    const view = render(
      <>
        <>
          {' '}
          <Description
            id="tracked-warning"
            className="input-description input-description-warning"
          >
            <Octicon symbol={warningIcon} />
            <span className="input-description-content">
              Remote branch name collision.
            </span>
          </Description>
          <AriaLiveContainer
            message="This branch name already exists on the remote."
            trackedUserInput="feature"
          />
        </>
        <>
          {' '}
          <Description
            id="tracked-error"
            className="input-description input-description-error"
          >
            <Octicon symbol={errorIcon} />
            <span className="input-description-content">
              Invalid branch name.
            </span>
          </Description>
          <AriaLiveContainer
            message="Branch names cannot end with a slash."
            trackedUserInput
          />
        </>
      </>
    )

    const liveRegions = Array.from(view.container.querySelectorAll('.sr-only'))
    const warnings = Array.from(
      view.container.querySelectorAll('.input-description-warning')
    )
    const errors = Array.from(
      view.container.querySelectorAll('.input-description-error')
    )

    assert.equal(liveRegions.length, 2)
    assert.equal(warnings.length, 1)
    assert.equal(errors.length, 1)
    assert.ok(
      liveRegions[0].textContent?.startsWith(
        'This branch name already exists on the remote.'
      )
    )
    assert.ok(
      liveRegions[1].textContent?.startsWith(
        'Branch names cannot end with a slash.'
      )
    )
  })

  it('renders textareas with labels, rows, refs, and value change callbacks', () => {
    const values: Array<string> = []
    let ref: HTMLTextAreaElement | null = null

    function onValueChanged(value: string) {
      values.push(value)
    }

    function onTextAreaRef(instance: HTMLTextAreaElement | null) {
      ref = instance
    }

    render(
      <Label className="text-area-component">
        {'Commit description'}
        <TextArea
          ref={onTextAreaRef}
          rows={5}
          value="Initial body"
          onContextMenu={showEditMenu}
          onChange={event => {
            onValueChanged(event.currentTarget.value)
          }}
          {...controlAttributes({ describedby: 'commit-help' })}
        />
      </Label>
    )

    const textarea = screen.getByRole('textbox', {
      name: 'Commit description',
    }) as HTMLTextAreaElement

    assert.equal(ref, textarea)
    assert.equal(textarea.getAttribute('rows'), '5')
    assert.equal(textarea.getAttribute('aria-describedby'), 'commit-help')

    fireEvent.change(textarea, { target: { value: 'Updated body' } })

    assert.deepEqual(values, ['Updated body'])
  })

  it('does not call onValueChanged when textarea onChange prevents default', () => {
    const values: Array<string> = []

    function onChange(event: React.FormEvent<HTMLTextAreaElement>) {
      event.preventDefault()
    }

    function onValueChanged(value: string) {
      values.push(value)
    }

    render(
      <Label className="text-area-component">
        {'Message'}
        <TextArea
          rows={3}
          onContextMenu={showEditMenu}
          onChange={event => {
            onChange(event)
            if (event.defaultPrevented) return
            onValueChanged(event.currentTarget.value)
          }}
        />
      </Label>
    )

    const textarea = screen.getByRole('textbox', { name: 'Message' })

    fireEvent.change(textarea, { target: { value: 'Blocked update' } })

    assert.deepEqual(values, [])
  })
})

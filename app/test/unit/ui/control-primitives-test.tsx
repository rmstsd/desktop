import { UNSAFE_PortalProvider } from 'react-aria/PortalProvider'
import { Button } from '@heroui/react/button'
import { Checkbox } from '@heroui/react/checkbox'
import { Label } from '@heroui/react/label'
import { Radio } from '@heroui/react/radio'
import { RadioGroup } from '@heroui/react/radio-group'
import { Fieldset } from '@heroui/react/fieldset'
import { controlAttributes } from '../../../src/ui/lib/aria-types'
import { ListBox } from '@heroui/react/list-box'
import { Select } from '@heroui/react/select'
import { Header } from '@heroui/react/header'
import assert from 'node:assert'
import { describe, it } from 'node:test'
import * as React from 'react'

import { fireEvent, render, screen, waitFor } from '../../helpers/ui/render'

describe('control primitives', () => {
  it('renders enabled buttons with forwarded refs, classes, and aria attributes', () => {
    let clicked = 0
    let menuOpened = 0
    let hovered = 0
    let buttonRef: HTMLButtonElement | null = null

    function onClick() {
      clicked++
    }

    function onContextMenu() {
      menuOpened++
    }

    function onMouseEnter() {
      hovered++
    }

    function onButtonRef(instance: HTMLButtonElement | null) {
      buttonRef = instance
    }

    render(
      <Button
        variant="secondary"
        className="button-component launch-button small-button"
        size="sm"
        ref={onButtonRef}
        onClick={onClick}
        onContextMenu={onContextMenu}
        onMouseEnter={onMouseEnter}
        render={props => <button {...props} role="switch" />}
        {...controlAttributes({
          expanded: true,
          haspopup: 'menu',
          pressed: true,
          controls: 'details-panel',
          label: 'Launch',
          describedby: 'launch-help',
        })}
      >
        Open
      </Button>
    )

    const button = screen.getByRole('switch', { name: 'Launch' })

    assert.equal(buttonRef, button)
    assert.ok(button.classList.contains('button-component'))
    assert.ok(button.classList.contains('launch-button'))
    assert.ok(button.classList.contains('small-button'))
    assert.equal(button.getAttribute('aria-expanded'), 'true')
    assert.equal(button.getAttribute('aria-haspopup'), 'menu')
    assert.equal(button.getAttribute('aria-pressed'), 'true')
    assert.equal(button.getAttribute('aria-controls'), 'details-panel')
    assert.equal(button.getAttribute('aria-describedby'), 'launch-help')
    assert.equal(fireEvent.click(button), true)
    fireEvent.contextMenu(button)
    fireEvent.mouseEnter(button)

    assert.equal(clicked, 1)
    assert.equal(menuOpened, 1)
    assert.equal(hovered, 1)
  })

  it('prevents disabled button interactions using native disabled state', () => {
    let clicked = 0
    let menuOpened = 0
    let hovered = 0

    function onClick() {
      clicked++
    }

    function onContextMenu() {
      menuOpened++
    }

    function onMouseEnter() {
      hovered++
    }

    render(
      <Button
        variant="secondary"
        className="button-component"
        isDisabled
        onClick={onClick}
        onContextMenu={true ? undefined : onContextMenu}
        onMouseEnter={true ? undefined : onMouseEnter}
      >
        Disabled action
      </Button>
    )

    const button = screen.getByRole('button', { name: 'Disabled action' })

    assert.equal(button.hasAttribute('disabled'), true)
    fireEvent.click(button)
    fireEvent.contextMenu(button)
    fireEvent.mouseEnter(button)

    assert.equal(clicked, 0)
    assert.equal(menuOpened, 0)
    assert.equal(hovered, 0)
  })

  it('renders checkbox labels, mixed state, and change wiring', () => {
    let changed = 0

    function onChange() {
      changed++
    }

    const view = render(
      <Checkbox
        className="checkbox-component"
        isSelected
        isIndeterminate
        onChange={onChange}
        onDoubleClick={event => event.stopPropagation()}
      >
        <Checkbox.Content>
          <Checkbox.Control>
            <Checkbox.Indicator />
          </Checkbox.Control>
          <Label>Enable feature</Label>
        </Checkbox.Content>
      </Checkbox>
    )

    const checkbox = screen.getByRole('checkbox', {
      name: 'Enable feature',
    }) as HTMLInputElement

    assert.equal(checkbox.checked, true)
    assert.equal(checkbox.indeterminate, true)

    fireEvent.click(checkbox)

    assert.equal(changed, 1)

    view.rerender(
      <Checkbox
        className="checkbox-component"
        isSelected={false}
        onChange={onChange}
        onDoubleClick={event => event.stopPropagation()}
      >
        <Checkbox.Content>
          <Checkbox.Control>
            <Checkbox.Indicator />
          </Checkbox.Control>
          <Label>Enable feature</Label>
        </Checkbox.Content>
      </Checkbox>
    )

    assert.equal(checkbox.checked, false)
    assert.equal(checkbox.indeterminate, false)
  })

  it('keeps checkbox double clicks from bubbling to ancestor handlers', () => {
    let parentDoubleClicks = 0

    function onParentDoubleClick() {
      parentDoubleClicks++
    }

    render(
      <div onDoubleClick={onParentDoubleClick}>
        <Checkbox
          className="checkbox-component"
          isSelected
          onDoubleClick={event => event.stopPropagation()}
        >
          <Checkbox.Content>
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Label>Stage file</Label>
          </Checkbox.Content>
        </Checkbox>
      </div>
    )

    const checkbox = screen.getByRole('checkbox', { name: 'Stage file' })

    fireEvent.doubleClick(checkbox)

    assert.equal(parentDoubleClicks, 0)
  })

  it('renders radio buttons and forwards selection plus double-click values', () => {
    const selections: Array<React.Key> = []
    const doubleClicks: Array<React.Key> = []

    function onSelected(value: React.Key) {
      selections.push(value)
    }

    function onDoubleClick(value: React.Key) {
      doubleClicks.push(value)
    }

    render(
      <RadioGroup
        value={false ? String('stash') : null}
        onChange={() => onSelected('stash')}
      >
        <Radio
          className="radio-button-component"
          value={String('stash')}
          inputRef={input => {
            if (input) input.tabIndex = 0
          }}
        >
          <Radio.Content onDoubleClick={event => onDoubleClick('stash')}>
            <Radio.Control>
              <Radio.Indicator />
            </Radio.Control>
            <Label>Stash changes</Label>
          </Radio.Content>
        </Radio>
      </RadioGroup>
    )

    const radio = screen.getByRole('radio', { name: 'Stash changes' })
    const label = radio.closest('label')

    assert.equal(radio.getAttribute('tabindex'), '0')
    assert.equal((radio as HTMLInputElement).checked, false)

    fireEvent.click(radio)
    fireEvent.doubleClick(label ?? radio)

    assert.deepEqual(selections, ['stash'])
    assert.deepEqual(doubleClicks, ['stash'])
  })

  it('submits the parent form when a segmented option is double-clicked', () => {
    let submissions = 0
    render(
      <form
        onSubmit={event => {
          event.preventDefault()
          submissions++
        }}
      >
        <Fieldset className="vertical-segmented-control">
          <Fieldset.Legend id="vertical-segment-control-label">
            Action
          </Fieldset.Legend>
          <RadioGroup
            className="vertical-segmented-control"
            value={String('open')}
            onChange={value => {
              const selected = [{ key: 'open', title: 'Open' }].find(
                option => String(option.key) === value
              )
              if (selected !== undefined) {
              }
            }}
          >
            {[{ key: 'open', title: 'Open' }].map(item => (
              <Radio
                className="radio-button-component"
                key={item.key}
                value={String(item.key)}
                inputRef={input => {
                  if (input) input.tabIndex = item.key === 'open' ? 0 : -1
                }}
              >
                <Radio.Content
                  onDoubleClick={event =>
                    event.currentTarget.closest('form')?.requestSubmit()
                  }
                >
                  <Radio.Control>
                    <Radio.Indicator />
                  </Radio.Control>
                  <Label>
                    <div className="title">{item.title}</div>
                  </Label>
                </Radio.Content>
              </Radio>
            ))}
          </RadioGroup>
        </Fieldset>
      </form>
    )

    fireEvent.doubleClick(screen.getByText('Open'))
    assert.equal(submissions, 1)
  })

  it('renders radio groups with one tabbable selected option and selection callbacks', () => {
    const selectedKeys: Array<React.Key> = []

    function onSelectionChanged(key: React.Key) {
      selectedKeys.push(key)
    }

    function renderLabel(key: React.Key) {
      return key === 'ask' ? 'Ask every time' : 'Move changes'
    }

    render(
      <RadioGroup
        value={String('ask')}
        onChange={value => {
          const selected = (['ask', 'move'] as const).find(
            option => String(option) === value
          )
          if (selected !== undefined) {
            onSelectionChanged(selected)
          }
        }}
        {...controlAttributes({ labelledby: 'switch-heading' })}
      >
        {(['ask', 'move'] as const).map(key => (
          <Radio
            className="radio-button-component"
            key={key}
            value={String(key)}
            inputRef={input => {
              if (input) input.tabIndex = key === 'ask' ? 0 : -1
            }}
          >
            <Radio.Content>
              <Radio.Control>
                <Radio.Indicator />
              </Radio.Control>
              <Label>{renderLabel(key)}</Label>
            </Radio.Content>
          </Radio>
        ))}
      </RadioGroup>
    )

    const group = screen.getByRole('radiogroup')
    const ask = screen.getByRole('radio', { name: 'Ask every time' })
    const move = screen.getByRole('radio', { name: 'Move changes' })

    assert.equal(group.getAttribute('aria-labelledby'), 'switch-heading')
    assert.equal(ask.getAttribute('tabindex'), '0')
    assert.equal(move.getAttribute('tabindex'), '-1')

    fireEvent.click(move)

    assert.deepEqual(selectedKeys, ['move'])
  })

  it('renders selects with associated labels and change callbacks', () => {
    const changed: Array<string> = []

    function onChange(value: string) {
      changed.push(value)
    }

    render(
      <Select
        className="select-component"
        value="main"
        onChange={key => {
          if (key !== null) {
            onChange(String(key))
          }
        }}
      >
        <Label>Default branch</Label>
        <Select.Trigger>
          <Select.Value />
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>
            <ListBox.Item id={String('main')} textValue="main">
              main
              <ListBox.ItemIndicator />
            </ListBox.Item>
            <ListBox.Item id={String('release')} textValue="release">
              release
              <ListBox.ItemIndicator />
            </ListBox.Item>
          </ListBox>
        </Select.Popover>
      </Select>
    )

    const trigger = screen.getByRole('button', { name: /Default branch/ })
    assert.equal(trigger.textContent, 'main')
    fireEvent.click(trigger)
    fireEvent.click(screen.getByRole('option', { name: 'release' }))

    assert.deepEqual(changed, ['release'])
  })
  it('keeps grouped choices inside the active dialog and restores focus on escape', async () => {
    const changes: string[] = []
    render(
      <dialog open>
        <UNSAFE_PortalProvider
          getContainer={() => document.querySelector('dialog')}
        >
          <Select
            className="select-component"
            value=""
            onChange={key => {
              if (key !== null) {
                ;(key => changes.push(key))(String(key))
              }
            }}
          >
            <Label>Scope</Label>
            <Select.Trigger>
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                <ListBox.Item id={String('')} textValue="All">
                  All
                  <ListBox.ItemIndicator />
                </ListBox.Item>
                <ListBox.Section>
                  <Header>Local</Header>
                  <ListBox.Item id={String('work')} textValue="work">
                    work
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                </ListBox.Section>
              </ListBox>
            </Select.Popover>
          </Select>
        </UNSAFE_PortalProvider>
      </dialog>
    )

    const trigger = screen.getByRole('button', { name: /Scope/ })
    assert.equal(trigger.textContent, 'All')
    trigger.focus()
    fireEvent.keyDown(trigger, { key: 'ArrowDown' })
    const list = screen.getByRole('listbox')
    assert.ok(trigger.closest('dialog')?.contains(list))
    assert.ok(screen.getByRole('option', { name: 'work' }))
    fireEvent.keyDown(list, { key: 'Escape' })
    assert.equal(screen.queryByRole('listbox'), null)
    await waitFor(() => assert.ok(document.activeElement === trigger))
    assert.deepEqual(changes, [])
  })
})

import { Dropdown } from '@heroui/react/dropdown'
import { Button } from '@heroui/react/button'
import { fireEvent, render, screen, waitFor } from '../../helpers/ui/render'
import assert from 'node:assert'
import { it } from 'node:test'
import * as React from 'react'

import { MergeCallToActionWithConflicts } from '../../../src/ui/history/merge-call-to-action-with-conflicts'
import { Branch, BranchType } from '../../../src/models/branch'
import { Repository } from '../../../src/models/repository'
import { ComputedAction } from '../../../src/models/computed-action'
import { createMockDispatcher } from '../../helpers/mock-dispatcher'

function getOptions() {
  return [
    { id: 'first', label: 'First' },
    { id: 'second', label: 'Second' },
    { id: 'third', label: 'Third' },
  ]
}

function renderMenu(props: {
  options: ReturnType<typeof getOptions>
  checkedOption?: string
  dropdownDisabled?: boolean
  onDropdownOpened?: () => void
  dropdownAriaLabel: string
  onCheckedOptionChange?: (item: { id: string }) => void
}) {
  if (props.dropdownDisabled) {
    return <Button isDisabled>{props.dropdownAriaLabel}</Button>
  }
  return (
    <Dropdown
      onOpenChange={open => {
        if (open) props.onDropdownOpened?.()
      }}
    >
      <Button>{props.dropdownAriaLabel}</Button>
      <Dropdown.Popover>
        <Dropdown.Menu
          key={JSON.stringify([
            props.checkedOption,
            props.options.map(item => item.id),
          ])}
          selectionMode="single"
          selectedKeys={[props.checkedOption ?? 'first']}
          onAction={key => props.onCheckedOptionChange?.({ id: String(key) })}
        >
          {props.options.map(item => (
            <Dropdown.Item id={item.id} textValue={item.label} key={item.id}>
              {item.label}
            </Dropdown.Item>
          ))}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  )
}

function pressKey(key: string) {
  const target = document.activeElement!
  fireEvent.keyDown(target, { key, code: key })
  fireEvent.keyUp(target, { key, code: key })
}
function highlightSecond() {
  const dropdown = screen.getByRole('button', { name: 'Choose option' })
  fireEvent.keyDown(dropdown, { key: 'ArrowDown' })
  pressKey('ArrowDown')
}

it('notifies only actual closed-to-open mouse and keyboard transitions', () => {
  let opened = 0
  const props = {
    options: getOptions(),
    dropdownAriaLabel: 'Choose option',
    onDropdownOpened: () => opened++,
  }
  const view = render(renderMenu({ ...props }))
  let button = screen.getByRole('button', { name: 'Choose option' })
  assert.strictEqual(opened, 0)
  fireEvent.click(button)
  assert.strictEqual(opened, 1)
  view.rerender(renderMenu({ ...props, options: getOptions() }))
  fireEvent.keyDown(button, { key: 'ArrowDown' })
  assert.strictEqual(opened, 1)
  pressKey('Escape')
  fireEvent.keyDown(button, { key: 'ArrowUp' })
  assert.strictEqual(opened, 2)
  view.rerender(renderMenu({ ...props, dropdownDisabled: true }))
  button = screen.getByRole('button', { name: 'Choose option' })
  assert.ok(button.matches(':disabled'))
  fireEvent.click(button)
  fireEvent.keyDown(button, { key: 'Enter' })
  assert.strictEqual(opened, 2)
  view.rerender(renderMenu({ ...props }))
  button = screen.getByRole('button', { name: 'Choose option' })
  fireEvent.click(button)
  assert.strictEqual(opened, 3)
})
it('preserves the highlighted merge operation when History preview finishes loading', async () => {
  const merges = new Array<boolean | undefined>()
  const dispatcher = createMockDispatcher({
    initializeMultiCommitOperation: () => {},
    incrementMetric: async () => {},
    mergeBranch: async (_repository, _branch, _status, isSquash) => {
      merges.push(isSquash)
    },
    executeCompare: async () => {},
    updateCompareForm: () => {},
  })
  const props: React.ComponentProps<typeof MergeCallToActionWithConflicts> = {
    repository: new Repository('/unused-history-fixture', 123, null, false),
    dispatcher,
    mergeStatus: { kind: ComputedAction.Loading },
    currentBranch: new Branch(
      'main',
      null,
      { sha: '1111111' },
      BranchType.Local,
      'refs/heads/main'
    ),
    comparisonBranch: new Branch(
      'topic',
      null,
      { sha: '2222222' },
      BranchType.Local,
      'refs/heads/topic'
    ),
    commitsBehind: 2,
  }
  const view = render(<MergeCallToActionWithConflicts {...props} />)
  screen.getByText('正在检查能否自动合并…')
  fireEvent.keyDown(screen.getByRole('button', { name: '合并方式' }), {
    key: 'ArrowDown',
  })
  pressKey('ArrowDown')
  assert.ok(
    screen.getByRole('menuitemradio', { name: /压缩合并/ }).matches(':focus')
  )

  view.rerender(
    <MergeCallToActionWithConflicts
      {...props}
      mergeStatus={{ kind: ComputedAction.Clean }}
    />
  )
  pressKey('Enter')
  assert.strictEqual(
    view.container.querySelector('.merge-message')?.textContent,
    '将 topic 的 2 个提交压缩为一次提交，再合并到 main。'
  )
  const primary = view.container.querySelector('.invoke-button')
  assert.ok(primary instanceof HTMLButtonElement)
  fireEvent.click(primary)
  await waitFor(() => assert.deepStrictEqual(merges, [true]))
})

it('preserves a highlighted option by id across fresh option arrays', () => {
  const selected = new Array<string>()
  const props = {
    options: getOptions(),
    checkedOption: 'first',
    dropdownAriaLabel: 'Choose option',
    onCheckedOptionChange: (option: { readonly id: string }) =>
      selected.push(option.id),
  }
  const view = render(renderMenu({ ...props }))
  highlightSecond()
  view.rerender(renderMenu({ ...props, options: getOptions() }))
  pressKey('Enter')
  assert.deepStrictEqual(selected, ['second'])
})

it('resets the highlight when its option is removed', () => {
  const selected = new Array<string>()
  const props = {
    options: getOptions(),
    checkedOption: 'first',
    dropdownAriaLabel: 'Choose option',
    onCheckedOptionChange: (option: { readonly id: string }) =>
      selected.push(option.id),
  }
  const view = render(renderMenu({ ...props }))
  highlightSecond()
  view.rerender(
    renderMenu({
      ...props,
      options: getOptions().filter(option => option.id !== 'second'),
    })
  )
  pressKey('Enter')
  assert.deepStrictEqual(selected, ['first'])
})

it('resets the highlight when the controlled checked value changes', () => {
  const selected = new Array<string>()
  const props = {
    options: getOptions(),
    checkedOption: 'first',
    dropdownAriaLabel: 'Choose option',
    onCheckedOptionChange: (option: { readonly id: string }) =>
      selected.push(option.id),
  }
  const view = render(renderMenu({ ...props }))
  highlightSecond()
  view.rerender(
    renderMenu({ ...props, options: getOptions(), checkedOption: 'third' })
  )
  pressKey('Enter')
  assert.deepStrictEqual(selected, ['third'])
})

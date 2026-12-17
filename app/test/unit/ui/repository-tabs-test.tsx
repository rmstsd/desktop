import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import * as React from 'react'

import { CloningRepository } from '../../../src/models/cloning-repository'
import { Repository } from '../../../src/models/repository'
import { Repositoryish } from '../../../src/ui/repositories-list/group-repositories'
import { RepositoryTabs } from '../../../src/ui/repositories-list/repository-tabs'
import { fireEvent, render, screen } from '../../helpers/ui/render'

const first = new Repository('/work/app', 1, null, false)
const second = new Repository('/personal/app', 2, null, false)
const aliased = new Repository('/work/tools', 3, null, false, '工具箱')
const cloning = new CloningRepository(
  '/work/tmp',
  'https://github.com/org/demo.git'
)

function setup(
  overrides: Partial<React.ComponentProps<typeof RepositoryTabs>> = {}
) {
  const selections = new Array<Repositoryish>()
  const menus = new Array<Repositoryish>()
  let additions = 0
  const props: React.ComponentProps<typeof RepositoryTabs> = {
    repositories: [first, second, aliased, cloning],
    selectedRepository: first,
    localRepositoryStateLookup: new Map(),
    onSelect: repository => selections.push(repository),
    onContextMenu: repository => menus.push(repository),
    onAdd: () => additions++,
    ...overrides,
  }
  const view = render(<RepositoryTabs {...props} />)
  return {
    selections,
    menus,
    get additions() {
      return additions
    },
    update: (next: Partial<typeof props>) =>
      view.rerender(<RepositoryTabs {...props} {...next} />),
  }
}

describe('RepositoryTabs', () => {
  it('distinguishes duplicate names, honors aliases and keeps cloning repositories in order', () => {
    const view = setup({ selectedRepository: null })
    assert.equal(screen.queryByRole('tab', { selected: true }), null)
    assert.deepEqual(
      screen.getAllByRole('tab').map(tab => tab.textContent),
      ['work/app', 'personal/app', '工具箱', 'demo']
    )
    fireEvent.click(screen.getByText('demo'))
    assert.deepEqual(view.selections, [cloning])
  })

  it('distinguishes identical parent names and allows selecting a missing repository', () => {
    const work = new Repository('/work/src/app', 4, null, false)
    const missing = new Repository('/personal/src/app', 5, null, true)
    const view = setup({
      repositories: [work, missing],
      selectedRepository: work,
    })
    assert.equal(
      screen.getByRole('tab', { selected: true }).textContent,
      'work/src/app'
    )
    fireEvent.click(screen.getByText('personal/src/app'))
    assert.deepEqual(view.selections, [missing])
  })

  it('matches selection by repository id and ignores clicks on the active tab', () => {
    const view = setup({
      selectedRepository: new Repository(first.path, first.id, null, false),
    })
    const active = screen.getByRole('tab', { selected: true })
    assert.equal(active.textContent, 'work/app')
    fireEvent.click(active)
    assert.deepEqual(view.selections, [])
    fireEvent.click(screen.getByText('personal/app'))
    assert.deepEqual(view.selections, [second])
    view.update({ selectedRepository: second })
    assert.equal(
      screen.getByRole('tab', { selected: true }).textContent,
      'personal/app'
    )
  })

  it('wraps keyboard navigation and moves focus to the selected repository', () => {
    const view = setup()
    const tabs = screen.getAllByRole('tab')
    tabs[0].focus()
    fireEvent.keyDown(tabs[0], { key: 'ArrowLeft' })
    assert.equal(document.activeElement, tabs[3])
    assert.deepEqual(view.selections, [cloning])
    view.update({ selectedRepository: cloning })
    fireEvent.keyDown(tabs[3], { key: 'ArrowRight' })
    assert.equal(document.activeElement, tabs[0])
    assert.deepEqual(view.selections, [cloning, first])
  })

  it('opens the target context menu and add action without switching repositories', () => {
    const view = setup()
    assert.equal(fireEvent.contextMenu(screen.getByText('工具箱')), false)
    assert.deepEqual(view.menus, [aliased])
    fireEvent.click(screen.getByRole('button', { name: '添加仓库' }))
    assert.equal(view.additions, 1)
    assert.deepEqual(view.selections, [])
  })

  it('scrolls overflowing tabs with a vertical wheel without intercepting zoom or horizontal scrolling', () => {
    setup()
    const strip = screen.getByRole('tablist').closest('.repository-tabs')
    assert.ok(strip)
    fireEvent.wheel(strip, { deltaY: 40 })
    assert.equal(strip.scrollLeft, 0)
    Object.defineProperties(strip, {
      clientWidth: { value: 250 },
      scrollWidth: { value: 500 },
    })
    fireEvent.wheel(strip, { deltaY: 40 })
    assert.equal(strip.scrollLeft, 40)
    fireEvent.wheel(strip, { deltaY: 40, ctrlKey: true })
    fireEvent.wheel(strip, { deltaY: 40, shiftKey: true })
    fireEvent.wheel(strip, { deltaY: 40, deltaX: 10 })
    assert.equal(strip.scrollLeft, 40)
  })

  it('marks only modified repositories and clears their count when changes disappear', () => {
    const view = setup({
      localRepositoryStateLookup: new Map([
        [first.id, { aheadBehind: null, changedFilesCount: 0 }],
        [second.id, { aheadBehind: null, changedFilesCount: 3 }],
      ]),
    })
    const strip = screen.getByRole('tablist')
    assert.equal(strip.querySelectorAll('.repository-tab-modified').length, 1)
    const modified = screen.getByRole('tab', { name: 'personal/app' })
    assert.ok(modified.querySelector('.repository-tab-modified'))
    view.update({ localRepositoryStateLookup: new Map() })
    assert.equal(strip.querySelector('.repository-tab-modified'), null)
  })
})

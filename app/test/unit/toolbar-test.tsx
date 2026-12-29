import assert from 'node:assert/strict'
import { describe, it, type TestContext } from 'node:test'
import '../helpers/ui/setup'
import { fireEvent, render } from '@testing-library/react'
import { Grid } from 'antd'
import { TestStatsStore } from '../helpers/test-stats-store'
import { RepositoryStateCache } from '../../src/lib/stores/repository-state-cache'
import { Branch, BranchType } from '../../src/models/branch'
import { Repository } from '../../src/models/repository'
import { TipState } from '../../src/models/tip'
import type { Progress } from '../../src/models/progress'
import type { Dispatcher } from '../../src/ui/dispatcher'
import { RepositoryToolbarActions } from '../../src/ui/toolbar/repository-toolbar-actions'
import {
  ActionButton,
  RepositoryIndicator,
} from '../../src/ui/toolbar/action-button'
import { RepositoryActions } from '../../src/ui/toolbar/repository-actions'
import { positionFoldout } from '../../src/ui/window/foldout'

function renderNetworkActions(t: TestContext, wide = true) {
  t.mock.method(Grid, 'useBreakpoint', () => ({
    sm: true,
    md: true,
    lg: wide,
  }))
  const repository = new Repository('/desktop', 1, null, false)
  const cache = new RepositoryStateCache(new TestStatsStore())
  const branch = new Branch(
    'main',
    'origin/main',
    { sha: 'abc' },
    BranchType.Local,
    'refs/heads/main'
  )
  cache.updateBranchesState(repository, () => ({
    tip: { kind: TipState.Valid, branch },
  }))
  const push = t.mock.fn()
  const pull = t.mock.fn()
  const toggle = t.mock.fn()
  const createBranch = t.mock.fn()
  const dispatcher = { push, pull } as unknown as Dispatcher
  const actions = (
    ahead: number,
    behind: number,
    tagsToPush: string[] = [],
    pushPullFetchProgress: Progress | null = null
  ) => (
    <RepositoryToolbarActions
      repository={repository}
      repositoryState={{
        ...cache.get(repository),
        remote: { name: 'origin', url: '/origin.git' },
        aheadBehind: { ahead, behind },
        tagsToPush,
        pushPullFetchProgress,
      }}
      dispatcher={dispatcher}
      onCreateBranch={createBranch}
      shouldNudge={false}
      isDropdownOpen={false}
      askForConfirmationOnForcePush={true}
      enableFocusTrap={false}
      onDropdownStateChanged={toggle}
    />
  )
  const ui = render(actions(0, 0))
  const button = (name: string) =>
    ui.container.querySelector<HTMLButtonElement>(`.toolbar-${name}-action`)!
  const count = (name: string) =>
    button(name).querySelector('.toolbar-network-icon .toolbar-network-count')
  const group = ui.container.querySelector<HTMLElement>(
    '.push-pull-toolbar-menu'
  )!
  return { ui, button, count, group, actions, pull, push, toggle, repository }
}

describe('repository toolbar', () => {
  it('keeps the counts with their arrows without moving the push options or the divider', t => {
    const {
      ui,
      actions,
      group,
      button,
      count,
      pull,
      push,
      toggle,
      repository,
    } = renderNetworkActions(t)
    const originalWidth = group.style.width
    const originalPush = button('push')
    assert.ok(originalWidth)
    assert.equal(count('pull'), null)
    assert.equal(count('push'), null)
    assert.ok(ui.getByText('推送'))
    ui.rerender(actions(1, 0))
    assert.equal(count('push')?.textContent, '1')
    assert.equal(count('pull'), null)
    assert.equal(ui.getByTitle('推送 1'), button('push'))
    ui.rerender(actions(7, 321, ['v1', 'v2']))
    assert.equal(group.style.width, originalWidth)
    assert.equal(button('push'), originalPush)
    assert.equal(count('push')?.textContent, '9')
    assert.equal(count('pull')?.textContent, '321')
    assert.ok(button('pull').querySelector('.toolbar-network-icon svg'))
    assert.ok(!ui.getByText('拉取').contains(count('pull')))
    assert.equal(button('pull').style.height, button('fetch').style.height)
    fireEvent.click(count('pull')!)
    fireEvent.click(count('push')!)
    assert.deepEqual(pull.mock.calls[0].arguments, [repository])
    assert.deepEqual(push.mock.calls[0].arguments, [repository])
    fireEvent.click(ui.getByText('推送选项'))
    assert.deepEqual(toggle.mock.calls[0].arguments, ['open'])
  })

  it('keeps progress and the count on the same button while hiding push options', t => {
    const { ui, actions, group, button, count } = renderNetworkActions(t)
    ui.rerender(actions(9, 321))
    const originalWidth = group.style.width
    assert.ok(ui.getByText('推送选项'))
    ui.rerender(
      actions(9, 321, [], {
        kind: 'push',
        remote: 'origin',
        branch: 'main',
        value: 0.5,
      })
    )
    assert.ok(button('push').querySelector('.toolbar-network-icon .ant-spin'))
    assert.ok(button('push').querySelector('.ant-progress'))
    assert.equal(count('push')?.textContent, '9')
    assert.equal(ui.queryByText('推送选项'), null)
    assert.equal(group.style.width, originalWidth)
  })

  it('shows compact counts with exact titles and hides zero counts', t => {
    const { ui, actions, button, count, group } = renderNetworkActions(t, false)
    ui.rerender(actions(1250, 12))
    assert.equal(ui.queryByText('推送'), null)
    assert.equal(button('push').title, '推送 1250')
    assert.equal(count('push')?.textContent, '1.3k')
    assert.equal(count('pull')?.textContent, '12')
    const compactWidth = group.style.width
    ui.rerender(actions(0, 0))
    assert.equal(group.style.width, compactWidth)
    assert.equal(button('pull').title, '拉取')
    assert.equal(button('push').title, '推送')
    assert.equal(ui.queryByText('推送选项'), null)
  })

  it('keeps the repository and branch inside the action row as it gets shorter', t => {
    let wide = true
    t.mock.method(Grid, 'useBreakpoint', () => ({
      sm: true,
      md: true,
      lg: wide,
    }))
    const open = t.mock.fn()
    const buttons = () => (
      <>
        <ActionButton label="推送" icon={<span>↑</span>} />
        <RepositoryIndicator
          name="desktop"
          branch="feature/ui"
          onClick={open}
        />
      </>
    )
    const ui = render(buttons())
    const indicator = ui.getByTitle('desktop · feature/ui')
    const action = ui.getByText('推送').closest('button')!
    const fullHeight = action.style.height
    assert.equal(indicator.style.height, fullHeight)
    assert.notEqual(indicator.style.position, 'absolute')
    wide = false
    ui.rerender(buttons())
    assert.equal(ui.getByTitle('推送'), action)
    assert.ok(parseFloat(action.style.height) < parseFloat(fullHeight))
    assert.equal(indicator.style.height, action.style.height)
    assert.ok(ui.getByText('feature/ui'))
    fireEvent.click(indicator)
    assert.equal(open.mock.callCount(), 1)
  })

  it('keeps the repository tool shortcuts available at high zoom', t => {
    t.mock.method(Grid, 'useBreakpoint', () => ({
      sm: false,
      md: false,
      lg: false,
    }))
    const openShell = t.mock.fn()
    const repository = new Repository('/desktop', 1, null, false)
    const ui = render(
      <RepositoryActions
        dispatcher={{ openShell } as unknown as Dispatcher}
        repository={repository}
        remote={null}
      />
    )
    assert.deepEqual(
      ui.getAllByRole('button').map(button => button.title),
      ['资源管理器', '终端', '编辑器', '远程仓库']
    )
    fireEvent.click(ui.getByTitle('终端'))
    assert.deepEqual(openShell.mock.calls[0].arguments, [repository.path])
  })

  it('positions toolbar menus below the whole bar while preserving other menu anchors', t => {
    const ui = render(
      <div id="desktop-app-toolbar" className="desktop-app-toolbar">
        <div className="push-pull-toolbar-menu">
          <div className="push-pull-dropdown-container">
            <div className="foldout push-pull-dropdown-panel">推送选项</div>
          </div>
        </div>
      </div>
    )
    const pane = ui.getByText('推送选项')
    const popup = pane.closest<HTMLDivElement>('.push-pull-dropdown-container')!
    const anchor = popup.parentElement!
    const toolbar = anchor.parentElement!
    t.mock.method(anchor, 'getBoundingClientRect', () => ({
      left: 20,
      bottom: 68,
      width: 90,
    }))
    t.mock.method(toolbar, 'getBoundingClientRect', () => ({ bottom: 85 }))
    const dispose = positionFoldout(popup)
    assert.equal(popup.style.top, '85px')
    assert.equal(pane.style.left, '20px')
    assert.equal(pane.style.minWidth, '90px')
    dispose?.()

    toolbar.removeAttribute('id')
    const disposeOther = positionFoldout(popup)
    assert.equal(popup.style.top, '68px')
    disposeOther?.()
  })
})

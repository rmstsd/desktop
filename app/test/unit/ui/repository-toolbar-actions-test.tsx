import assert from 'node:assert/strict'
import { describe, it, mock } from 'node:test'
import * as React from 'react'
import { Branch, BranchType } from '../../../src/models/branch'
import { DiffSelection, DiffSelectionType } from '../../../src/models/diff'
import { FetchType } from '../../../src/models/fetch'
import { Repository } from '../../../src/models/repository'
import {
  AppFileStatusKind,
  WorkingDirectoryFileChange,
  WorkingDirectoryStatus,
} from '../../../src/models/status'
import { TipState } from '../../../src/models/tip'
import { RepositoryToolbarActions } from '../../../src/ui/toolbar/repository-toolbar-actions'
import { createTestRepositoryStateCache } from '../../helpers/app-store-test-harness'
import { createMockDispatcher } from '../../helpers/mock-dispatcher'
import { fireEvent, render, screen } from '../../helpers/ui/render'

function setup(upstream: string | null = 'origin/main') {
  const repository = new Repository('/first', 1, null, false)
  const initial = createTestRepositoryStateCache().get(repository)
  const branch = new Branch(
    'main',
    upstream,
    { sha: '123' },
    BranchType.Local,
    'refs/heads/main'
  )
  const actions = {
    fetch: mock.fn(async () => {}),
    pull: mock.fn(async () => {}),
    push: mock.fn(async () => {}),
    confirmOrForcePush: mock.fn(async () => {}),
    createStashForCurrentBranch: mock.fn(async () => true),
  }
  const props = {
    repository,
    repositoryState: {
      ...initial,
      branchesState: {
        ...initial.branchesState,
        tip: { kind: TipState.Valid, branch } as const,
      },
      remote: { name: 'origin', url: 'https://example.org/main.git' },
      aheadBehind: upstream ? { ahead: 0, behind: 0 } : null,
    },
    dispatcher: createMockDispatcher(actions),
    shouldNudge: false,
    isDropdownOpen: false,
    askForConfirmationOnForcePush: true,
    enableFocusTrap: false,
    onDropdownStateChanged: () => {},
    onCreateBranch: mock.fn(),
  }
  return { props, ...actions }
}

function click(name: string) {
  fireEvent.click(screen.getByRole('button', { name }))
}

describe('RepositoryToolbarActions', () => {
  it('keeps all five actions in order and targets the selected repository', () => {
    const { props, fetch, pull, push, createStashForCurrentBranch } = setup()
    const view = render(<RepositoryToolbarActions {...props} />)
    assert.deepEqual(
      screen.getAllByRole('button').map(button => button.textContent),
      ['获取', '拉取', '推送', '新建分支', '贮藏']
    )
    click('获取')
    assert.deepEqual(fetch.mock.calls[0].arguments, [
      props.repository,
      FetchType.UserInitiatedTask,
    ])

    const other = new Repository('/other', 2, null, false)
    const file = new WorkingDirectoryFileChange(
      'README.md',
      { kind: AppFileStatusKind.Modified },
      DiffSelection.fromInitialSelection(DiffSelectionType.All)
    )
    view.rerender(
      <RepositoryToolbarActions
        {...props}
        repository={other}
        repositoryState={{
          ...props.repositoryState,
          changesState: {
            ...props.repositoryState.changesState,
            workingDirectory: WorkingDirectoryStatus.fromFiles([file]),
          },
        }}
      />
    )
    click('获取')
    click('拉取')
    click('推送')
    click('新建分支')
    click('贮藏')
    assert.deepEqual(fetch.mock.calls[1].arguments, [
      other,
      FetchType.UserInitiatedTask,
    ])
    assert.deepEqual(pull.mock.calls[0].arguments, [other])
    assert.deepEqual(push.mock.calls[0].arguments, [other])
    assert.equal(props.onCreateBranch.mock.callCount(), 1)
    assert.deepEqual(createStashForCurrentBranch.mock.calls[0].arguments, [
      other,
    ])
  })

  it('allows publishing an untracked branch but prevents pulling and stashing a clean tree', () => {
    const { props, pull, push, createStashForCurrentBranch } = setup(null)
    render(<RepositoryToolbarActions {...props} />)
    click('拉取')
    click('推送')
    click('贮藏')
    assert.equal(pull.mock.callCount(), 0)
    assert.deepEqual(push.mock.calls[0].arguments, [props.repository])
    assert.equal(createStashForCurrentBranch.mock.callCount(), 0)
  })

  it('blocks concurrent network actions', () => {
    const { props, fetch, pull, push } = setup()
    render(
      <RepositoryToolbarActions
        {...props}
        repositoryState={{
          ...props.repositoryState,
          isPushPullFetchInProgress: true,
        }}
      />
    )
    click('获取')
    click('拉取')
    click('推送')
    assert.equal(fetch.mock.callCount(), 0)
    assert.equal(pull.mock.callCount(), 0)
    assert.equal(push.mock.callCount(), 0)
  })

  it('shows separate counts and keeps a recommended force push behind the dropdown', () => {
    const { props, push, confirmOrForcePush } = setup()
    const repositoryState = {
      ...props.repositoryState,
      aheadBehind: { ahead: 2, behind: 3 },
      branchesState: {
        ...props.repositoryState.branchesState,
        forcePushBranches: new Map([['main', '123']]),
      },
    }
    const view = render(
      <RepositoryToolbarActions {...props} repositoryState={repositoryState} />
    )
    assert.equal(
      screen.getByText('拉取').closest('button')?.textContent,
      '拉取3'
    )
    const pushButton = screen.getByText('推送').closest('button')
    assert.equal(pushButton?.textContent, '推送2')
    fireEvent.click(pushButton)
    assert.deepEqual(push.mock.calls[0].arguments, [props.repository])
    assert.equal(confirmOrForcePush.mock.callCount(), 0)

    view.rerender(
      <RepositoryToolbarActions
        {...props}
        repositoryState={repositoryState}
        isDropdownOpen={true}
      />
    )
    fireEvent.click(screen.getByText('强制推送到 origin'))
    assert.deepEqual(confirmOrForcePush.mock.calls[0].arguments, [
      props.repository,
    ])
  })
})

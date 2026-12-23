import assert from 'node:assert'
import { describe, it, mock } from 'node:test'

import { shell } from '../../../src/lib/app-shell'
import { Repository } from '../../../src/models/repository'
import type { Dispatcher } from '../../../src/ui/dispatcher'
import { RevealInFileManagerLabel } from '../../../src/ui/lib/context-menu'
import { RepositoryActions } from '../../../src/ui/toolbar/repository-actions'
import { fireEvent, render, screen } from '../../helpers/ui/render'
import {advanceTimersBy,enableTestTimers,resetTestTimers} from '../../helpers/ui/timers'

const repository = new Repository('/repo with spaces', 1, null, false)

function createDispatcher() {
  const methods = {
    openInBrowser: mock.fn(async () => true),
    openInSelectedExternalEditor: mock.fn(async () => {}),
    openShell: mock.fn(async () => {}),
    postError: mock.fn(async (_error: Error) => {}),
  }
  return { ...methods, dispatcher: methods as unknown as Dispatcher }
}

describe('repository toolbar actions', () => {
 it('delays toolbar hints and cleans up after the checkout closes', t=>{
   enableTestTimers(['setTimeout'])
   t.after(resetTestTimers)
   const {dispatcher}=createDispatcher()
   const view=render(<RepositoryActions dispatcher={dispatcher} repository={repository} remote={null}/>)
   const button=screen.getByRole('button',{name:'在 VS Code 中打开'})
   fireEvent.pointerMove(document.body,{pointerType:'mouse'})
   fireEvent.pointerEnter(button,{pointerType:'mouse'})
   advanceTimersBy(399)
   assert.ok(screen.queryByRole('tooltip')===null)
   advanceTimersBy(1)
   assert.equal(screen.getByRole('tooltip').textContent, '在 VS Code 中打开')
   view.unmount()
   assert.ok(screen.queryByRole('tooltip')===null)
 })

  it('uses the selected checkout for the file manager, terminal and VS Code', t => {
    const show = t.mock.method(shell, 'showFolderContents', () => {})
    const { dispatcher, openInSelectedExternalEditor, openShell } =
      createDispatcher()
    const view = render(
      <RepositoryActions
        dispatcher={dispatcher}
        repository={repository}
        remote={null}
      />
    )

    fireEvent.click(
      screen.getByRole('button', { name: RevealInFileManagerLabel })
    )
    assert.deepStrictEqual(show.mock.calls[0].arguments, [repository.path])

    const other = new Repository('/other worktree', 1, null, false)
    view.rerender(
      <RepositoryActions
        dispatcher={dispatcher}
        repository={other}
        remote={null}
      />
    )
    fireEvent.click(screen.getByRole('button', { name: '在 VS Code 中打开' }))
    assert.deepStrictEqual(
      openInSelectedExternalEditor.mock.calls[0].arguments,
      [other.path, 'Visual Studio Code', null]
    )

    fireEvent.click(screen.getByRole('button', { name: '在终端中打开' }))
    assert.deepStrictEqual(openShell.mock.calls[0].arguments, [other.path])
  })

  it('tracks the selected terminal and delegates built-in and custom launches', () => {
    const { dispatcher, openShell } = createDispatcher()
    const toolbar = (shellLabel?: string) => (
      <RepositoryActions
        dispatcher={dispatcher}
        repository={repository}
        remote={null}
        shellLabel={shellLabel}
      />
    )
    const view = render(toolbar('PowerShell Core'))
    for (const [shell, name] of [
      ['PowerShell Core', '在 PowerShell Core 中打开'],
      ['Windows Terminal', '在 Windows 终端中打开'],
      ['Git Bash', '在 Git Bash 中打开'],
      [undefined, '在终端中打开'],
    ] as const) {
      view.rerender(toolbar(shell))
      fireEvent.click(screen.getByRole('button', { name }))
    }
    assert.deepStrictEqual(
      openShell.mock.calls.map(call => call.arguments),
      Array.from({ length: 4 }, () => [repository.path])
    )
  })

  it('opens the current remote without credentials and handles a missing remote', () => {
    const { dispatcher, openInBrowser, postError } = createDispatcher()
    const remote = {
      name: 'origin',
      url: 'https://user:password@example.org/team/repo.git?key=private',
    }
    const view = render(
      <RepositoryActions
        dispatcher={dispatcher}
        repository={repository}
        remote={remote}
      />
    )
    const button = screen.getByRole('button', { name: '打开远程仓库' })
    fireEvent.click(button)
    assert.deepStrictEqual(openInBrowser.mock.calls[0].arguments, [
      'https://example.org/team/repo',
    ])

    view.rerender(
      <RepositoryActions
        dispatcher={dispatcher}
        repository={repository}
        remote={null}
      />
    )
    fireEvent.click(button)
    assert.strictEqual(openInBrowser.mock.callCount(), 1)
    assert.match(
      postError.mock.calls[0].arguments[0].message,
      /尚未配置远程仓库/
    )
  })
})

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { ipcRenderer } from 'electron'
import { Branch, BranchType } from '../../../src/models/branch'
import { Repository } from '../../../src/models/repository'
import { DeleteBranch, DeleteRemoteBranch } from '../../../src/ui/delete-branch'
import { createMockDispatcher } from '../../helpers/mock-dispatcher'
import { fireEvent, render, screen } from '../../helpers/ui/render'

const repository = new Repository('/repo', 1, null, false)
const local = new Branch(
  'feature',
  'origin/feature',
  { sha: 'abc123' },
  BranchType.Local,
  'refs/heads/feature'
)
const remote = new Branch(
  'origin/feature',
  null,
  { sha: 'abc123' },
  BranchType.Remote,
  'refs/remotes/origin/feature'
)

describe('Delete branch dialogs', () => {
  const previousSend = ipcRenderer.send
  before(() => {
    ipcRenderer.send = () => {}
  })
  after(() => {
    ipcRenderer.send = previousSend
  })

  for (const branch of [local, remote]) {
    it(`puts cancel first and keeps it as the default for ${branch.name}`, t => {
      const props = {
        branch,
        repository,
        dispatcher: createMockDispatcher({}),
        onDismissed: () => {},
        onDeleted: () => assert.fail('Unexpected deletion'),
      }
      const view = render(
        branch === local ? (
          <DeleteBranch {...props} existsOnRemote={false} />
        ) : (
          <DeleteRemoteBranch {...props} />
        )
      )
      assert.ok(
        screen.getByText(branch === local ? '删除分支' : '删除远程分支')
      )
      const buttons = view.container.querySelectorAll('.button-group button')
      assert.deepEqual(
        Array.from(buttons, button => button.textContent),
        ['取消', '删除']
      )
      assert.equal(buttons[0].getAttribute('type'), 'submit')
      assert.equal(buttons[1].getAttribute('type'), 'button')
      assert.ok(buttons[0].classList.contains('button--secondary'))
      assert.ok(buttons[1].classList.contains('button--danger'))
      const form = view.container.querySelector('form')
      assert.ok(form)
      const onReset = t.mock.fn()
      form.addEventListener('reset', onReset)
      fireEvent.click(buttons[0])
      assert.equal(onReset.mock.callCount(), 1)
    })
  }

  for (const includeRemote of [false, true]) {
    it(`deletes a tracked branch with includeRemote=${includeRemote}`, () => {
      const calls = new Array<boolean | undefined>()
      const dispatcher = createMockDispatcher({
        deleteLocalBranch: async (repo, branch, include) => {
          assert.equal(repo, repository)
          assert.equal(branch, local)
          calls.push(include)
        },
      })
      render(
        <DeleteBranch
          repository={repository}
          branch={local}
          dispatcher={dispatcher}
          existsOnRemote={true}
          onDismissed={() => {}}
          onDeleted={() => {}}
        />
      )
      const checkbox = screen.getByRole('checkbox', { hidden: true })
      assert.ok(checkbox instanceof HTMLInputElement)
      assert.equal(checkbox.checked, false)
      if (includeRemote) {
        fireEvent.click(checkbox)
      }
      fireEvent.click(screen.getByText('删除'))
      assert.deepEqual(calls, [includeRemote])
    })
  }
})

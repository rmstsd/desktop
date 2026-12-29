import assert from 'node:assert/strict'
import { beforeEach, describe, it, mock, type TestContext } from 'node:test'
import '../helpers/ui/setup'
import { fireEvent, render, waitFor } from '@testing-library/react'
import { gitHubRepoFixture } from '../helpers/github-repo-builder'
import { API, APIRepoRuleType } from '../../src/lib/api'
import { Account } from '../../src/models/account'
import { Branch, BranchType } from '../../src/models/branch'
import { Repository } from '../../src/models/repository'
import { TipState } from '../../src/models/tip'
import { CreateBranch } from '../../src/ui/create-branch'
import type { Dispatcher } from '../../src/ui/dispatcher'
import { RenameBranch } from '../../src/ui/rename-branch'
import { DialogStackContext } from '../../src/ui/window/modal-host'

const repository = new Repository('/repo', 1, null, false)

function branch(name: string, type = BranchType.Local) {
  const prefix = type === BranchType.Local ? 'refs/heads/' : 'refs/remotes/'
  return new Branch(name, null, { sha: 'abc' }, type, prefix + name)
}

const main = branch('main')
const current = branch('feature/ui')
const remote = branch('origin/release', BranchType.Remote)

function setup({
  rename = false,
  initialName = '',
  defaultBranch = main,
  unborn = false,
  enforceRules = false,
} = {}) {
  const createBranch = mock.fn<Dispatcher['createBranch']>()
  const renameBranch = mock.fn<Dispatcher['renameBranch']>()
  const onDismissed = mock.fn()
  const account = Account.anonymous()
  const props = {
    dispatcher: { createBranch, renameBranch } as unknown as Dispatcher,
    repository: enforceRules
      ? new Repository(
          '/repo',
          1,
          gitHubRepoFixture({ owner: 'owner', name: 'repo' }),
          false,
          null,
          {},
          false,
          undefined,
          undefined,
          account.login
        )
      : repository,
    allBranches: [main, current, remote],
    accounts: enforceRules ? [account] : [],
    cachedRepoRulesets: new Map([
      [1, { id: 1, current_user_can_bypass: 'never' as const }],
    ]),
    onDismissed,
  }

  const ui = render(
    <DialogStackContext.Provider value={{ isTopMost: true }}>
      {rename ? (
        <RenameBranch {...props} branch={current} />
      ) : (
        <CreateBranch
          {...props}
          tip={
            unborn
              ? { kind: TipState.Unborn, ref: 'main' }
              : { kind: TipState.Valid, branch: current }
          }
          defaultBranch={defaultBranch}
          upstreamDefaultBranch={null}
          upstreamGitHubRepository={null}
          initialName={initialName}
        />
      )}
    </DialogStackContext.Provider>
  )
  const input = ui.getByLabelText('分支名称')
  const submit = document.querySelector('button[type=submit]')
  assert.ok(submit instanceof HTMLButtonElement)
  const change = (value: string) =>
    fireEvent.change(input, { target: { value } })
  return { ui, change, submit, onDismissed, renameBranch, createBranch }
}

describe('branch name dialogs', () => {
  beforeEach((t: TestContext) => {
    // jsdom cannot measure the pseudo-element for the modal scrollbar.
    const getStyle = window.getComputedStyle.bind(window)
    t.mock.method(globalThis, 'getComputedStyle', (element: Element) =>
      getStyle(element)
    )
    // Ant Design observes the viewport to lay out form labels.
    Object.assign(window, {
      matchMedia: () => ({
        matches: false,
        addEventListener() {},
        removeEventListener() {},
      }),
    })
  })

  it('checks prefilled and sanitized names against local branches before creating', async () => {
    const { change, submit, createBranch, onDismissed } = setup({
      initialName: 'main',
    })
    assert.equal(submit.disabled, true)
    for (const value of [
      ' feature/ui',
      'feature',
      'main/sub',
      'HEAD',
      '/bad',
      'a//b',
      'a/.b',
      'a.lock/b',
      '   ',
    ]) {
      change(value)
      assert.equal(submit.disabled, true, value)
    }
    change('release')
    assert.equal(submit.disabled, false)
    fireEvent.click(submit)
    fireEvent.click(submit)
    await waitFor(() => assert.equal(onDismissed.mock.callCount(), 1))
    assert.equal(createBranch.mock.callCount(), 1)
    assert.deepEqual(createBranch.mock.calls[0].arguments, [
      repository,
      'release',
      null,
      false,
    ])
  })

  it('uses the canonical local base ref and the sanitized name', async () => {
    const { ui, submit, createBranch, onDismissed } = setup({
      initialName: 'fix ui',
    })
    fireEvent.click(ui.getByText('main'))
    fireEvent.click(submit)
    await waitFor(() => assert.equal(onDismissed.mock.callCount(), 1))
    assert.deepEqual(createBranch.mock.calls[0].arguments, [
      repository,
      'fix-ui',
      main.ref,
      false,
    ])
  })

  it('refuses unchanged names and collisions while allowing case-only renames', async () => {
    const { change, submit, renameBranch, onDismissed } = setup({
      rename: true,
    })
    assert.equal(submit.disabled, true)
    change('main')
    assert.equal(submit.disabled, true)
    change('feature/UI')
    assert.equal(submit.disabled, false)
    fireEvent.click(submit)
    await waitFor(() => assert.equal(onDismissed.mock.callCount(), 1))
    assert.deepEqual(renameBranch.mock.calls[0].arguments, [
      repository,
      current,
      'feature/UI',
    ])
  })

  it('uses the selected remote base without inheriting its upstream', async () => {
    const { ui, submit, createBranch, onDismissed } = setup({
      initialName: 'feature/new',
      defaultBranch: remote,
    })
    fireEvent.click(ui.getByText('origin/release'))
    fireEvent.click(submit)
    await waitFor(() => assert.equal(onDismissed.mock.callCount(), 1))
    assert.deepEqual(createBranch.mock.calls[0].arguments, [
      repository,
      'feature/new',
      remote.ref,
      true,
    ])
  })

  it('does not offer to branch from an unborn HEAD', () => {
    const { submit } = setup({ initialName: 'new', unborn: true })
    assert.equal(submit.disabled, true)
  })

  it('checks rules even when a prefilled name is submitted immediately', async t => {
    const rules = t.mock.method(
      API.prototype,
      'fetchRepoRulesForBranch',
      async () => [{ ruleset_id: 1, type: APIRepoRuleType.Creation }]
    )
    const { ui, submit, createBranch, onDismissed } = setup({
      initialName: 'restricted',
      enforceRules: true,
    })
    fireEvent.click(submit)
    await ui.findByText('仓库规则不允许使用分支名称「restricted」。')
    assert.equal(rules.mock.callCount(), 1)
    assert.equal(submit.disabled, true)
    assert.equal(createBranch.mock.callCount(), 0)
    assert.equal(onDismissed.mock.callCount(), 0)
  })
})

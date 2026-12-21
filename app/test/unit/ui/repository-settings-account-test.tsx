import assert from 'node:assert'
import { before, beforeEach, describe, it, mock } from 'node:test'
import { Account } from '../../../src/models/account'
import { GitHubRepository } from '../../../src/models/github-repository'
import { Owner } from '../../../src/models/owner'
import { Repository } from '../../../src/models/repository'
import type { Dispatcher } from '../../../src/ui/dispatcher'
import { fireEvent, render, screen, waitFor } from '../../helpers/ui/render'

const endpoint = 'https://api.github.com'
const personal = new Account('personal', endpoint, 'token', [], '', 1, '')
const work = new Account('work', endpoint, 'token', [], '', 2, '')
const enterprise = new Account(
  'enterprise',
  'https://enterprise.example.com/api/v3',
  'token',
  [],
  '',
  3,
  ''
)
const setConfigValue = mock.fn(async () => {})
const remote = {
  name: 'origin',
  url: 'https://github.com/owner/repository',
  fetch: '+refs/heads/*:refs/remotes/origin/*',
}

before(() => {
  mock.module('../../../src/lib/git/index.ts', {
    namedExports: { readGitIgnoreAtRoot: async () => '' },
  })
  mock.module('../../../src/lib/git/config.ts', {
    namedExports: {
      getConfigValue: async () => null,
      getGlobalConfigValue: async () => '',
      setConfigValue,
      removeConfigValue: async () => {},
    },
  })
  mock.module('../../../src/ui/main-process-proxy.ts', {
    namedExports: { sendDialogDidOpen: () => {} },
  })
})

beforeEach(() => setConfigValue.mock.resetCalls())

function createRepository(
  login: string | null = null,
  github = true,
  accountEndpoint: string | null = null
) {
  return new Repository(
    '/repository',
    1,
    github
      ? new GitHubRepository('repository', new Owner('owner', endpoint, 1), 1)
      : null,
    false,
    null,
    {},
    false,
    undefined,
    undefined,
    login,
    accountEndpoint
  )
}

async function renderSettings(
  repository = createRepository(),
  accounts: ReadonlyArray<Account> = [personal, work, enterprise]
) {
  const { RepositorySettings } = await import(
    '../../../src/ui/repository-settings/repository-settings'
  )
  const updateRepositoryAccount = mock.fn<
    Dispatcher['updateRepositoryAccount']
  >(async (_, login) => createRepository(login))
  const setRemoteURL = mock.fn<Dispatcher['setRemoteURL']>(async () => {})
  const refreshAuthor = mock.fn<Dispatcher['refreshAuthor']>(async () => {})
  const incrementMetric = mock.fn<Dispatcher['incrementMetric']>(async () => {})
  const onDismissed = mock.fn()
  const dispatcher: Pick<
    Dispatcher,
    | 'updateRepositoryAccount'
    | 'setRemoteURL'
    | 'refreshAuthor'
    | 'updateRepositoryWorkflowPreferences'
    | 'incrementMetric'
  > = {
    updateRepositoryAccount,
    setRemoteURL,
    refreshAuthor,
    updateRepositoryWorkflowPreferences: async () => {},
    incrementMetric,
  }
  const props = {
    repository,
    accounts,
    repositoryAccount: null,
    dispatcher: dispatcher as Dispatcher,
    remote,
    onDismissed,
  }
  const view = render(<RepositorySettings {...props} />)
  view.container.querySelector('dialog')?.setAttribute('open', '')
  await waitFor(() =>
    assert.ok(screen.getByRole('button', { name: '保存', hidden: true }))
  )
  return {
    ...view,
    onDismissed,
    incrementMetric,
    updateRepositoryAccount,
    setRemoteURL,
    refreshAuthor,
    update: (updatedRepository = repository, accounts = props.accounts) =>
      view.rerender(
        <RepositorySettings
          {...props}
          repository={updatedRepository}
          accounts={accounts}
        />
      ),
  }
}

function accountSelect() {
  return screen.getByRole('button', { name: /账户/ })
}

function chooseAccount(name: string) {
  fireEvent.click(accountSelect())
  fireEvent.click(screen.getByRole('option', { name }))
}

function accountOptions() {
  const trigger = accountSelect()
  fireEvent.click(trigger)
  const options = screen
    .getAllByRole('option')
    .map(option => option.textContent)
  fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Escape' })
  return options
}

function save() {
  fireEvent.click(screen.getByRole('button', { name: '保存', hidden: true }))
}

describe('RepositorySettings account', () => {
  it('shows only matching accounts and does not implicitly assign one when saved', async () => {
    const view = await renderSettings()
    assert.strictEqual(accountSelect().textContent, '未关联账户')
    assert.deepStrictEqual(accountOptions(), [
      '未关联账户',
      '@personal',
      '@work',
    ])
    save()
    await waitFor(() =>
      assert.strictEqual(view.onDismissed.mock.callCount(), 1)
    )
    assert.strictEqual(view.updateRepositoryAccount.mock.callCount(), 0)
  })

  it('preserves and displays an assigned signed-out login without saving it again', async () => {
    const view = await renderSettings(createRepository('signed-out'))
    assert.strictEqual(accountSelect().textContent, '@signed-out（已退出登录）')
    assert.ok(accountOptions().includes('@signed-out（已退出登录）'))
    save()
    await waitFor(() =>
      assert.strictEqual(view.onDismissed.mock.callCount(), 1)
    )
    assert.strictEqual(view.updateRepositoryAccount.mock.callCount(), 0)
  })

  it('saves explicit assignment without changing Git authorship', async () => {
    const repository = createRepository()
    const view = await renderSettings(repository)
    chooseAccount('@work')
    save()
    await waitFor(() =>
      assert.strictEqual(view.onDismissed.mock.callCount(), 1)
    )
    assert.deepStrictEqual(
      view.updateRepositoryAccount.mock.calls[0].arguments,
      [repository, 'work']
    )
    assert.deepStrictEqual(
      view.incrementMetric.mock.calls.map(c => c.arguments[0]),
      ['repositoryAccountChangedFromSettingsCount']
    )
    assert.strictEqual(setConfigValue.mock.callCount(), 0)
    assert.strictEqual(view.refreshAuthor.mock.callCount(), 0)
  })

  it('recognizes assigned logins without changing their casing on save', async () => {
    const view = await renderSettings(createRepository('Personal'))
    assert.strictEqual(accountSelect().textContent, '@personal')
    assert.ok(!accountOptions().some(label => label?.includes('已退出登录')))
    save()
    await waitFor(() =>
      assert.strictEqual(view.onDismissed.mock.callCount(), 1)
    )
    assert.strictEqual(view.updateRepositoryAccount.mock.callCount(), 0)
  })

  it('supports explicitly clearing an assignment', async () => {
    const repository = createRepository('personal')
    const view = await renderSettings(repository)
    chooseAccount('未关联账户')
    save()
    await waitFor(() =>
      assert.strictEqual(view.onDismissed.mock.callCount(), 1)
    )
    assert.deepStrictEqual(
      view.updateRepositoryAccount.mock.calls[0].arguments,
      [repository, null]
    )
  })

  it('preserves account and remote edits across unrelated props updates', async () => {
    const view = await renderSettings()
    chooseAccount('@work')
    const input = screen.getByRole('textbox', { hidden: true })
    fireEvent.change(input, {
      target: { value: 'https://github.com/owner/new' },
    })
    view.update(createRepository(), [personal, work])
    assert.strictEqual(accountSelect().textContent, '@work')
    assert.ok(input instanceof HTMLInputElement)
    assert.strictEqual(input.value, 'https://github.com/owner/new')
    save()
    await waitFor(() =>
      assert.strictEqual(view.onDismissed.mock.callCount(), 1)
    )
    assert.strictEqual(view.updateRepositoryAccount.mock.callCount(), 1)
    assert.strictEqual(view.setRemoteURL.mock.callCount(), 1)
  })

  it('sets the remote URL on the repository with its newly saved account', async () => {
    const view = await renderSettings()
    chooseAccount('@work')
    fireEvent.change(screen.getByRole('textbox', { hidden: true }), {
      target: { value: 'https://github.com/owner/new' },
    })
    save()
    await waitFor(() =>
      assert.strictEqual(view.onDismissed.mock.callCount(), 1)
    )
    const [repository] = view.setRemoteURL.mock.calls[0].arguments
    assert.strictEqual(repository.login, 'work')
  })

  it('does not overwrite external assignment updates when the field is untouched', async () => {
    const view = await renderSettings()
    view.update(createRepository('personal'))
    assert.strictEqual(accountSelect().textContent, '@personal')
    save()
    await waitFor(() =>
      assert.strictEqual(view.onDismissed.mock.callCount(), 1)
    )
    assert.strictEqual(view.updateRepositoryAccount.mock.callCount(), 0)
  })

  it('retains the dialog and selection when saving the account fails', async () => {
    const view = await renderSettings()
    view.updateRepositoryAccount.mock.mockImplementation(async () => {
      throw new Error('Account could not be saved')
    })
    chooseAccount('@work')
    save()
    await waitFor(() => assert.ok(screen.getByText(/保存仓库账户失败/)))
    assert.strictEqual(view.onDismissed.mock.callCount(), 0)
    assert.strictEqual(accountSelect().textContent, '@work')
  })

  it('offers accounts on every host for repositories without a GitHub repository', async () => {
    const repository = createRepository(null, false)
    const view = await renderSettings(repository)
    assert.deepStrictEqual(accountOptions(), [
      '未关联账户',
      '@personal (GitHub.com)',
      '@work (GitHub.com)',
      '@enterprise (enterprise.example.com)',
    ])
    chooseAccount('@enterprise (enterprise.example.com)')
    save()
    await waitFor(() =>
      assert.strictEqual(view.onDismissed.mock.callCount(), 1)
    )
    assert.deepStrictEqual(
      view.updateRepositoryAccount.mock.calls[0].arguments,
      [repository, 'enterprise', enterprise.endpoint]
    )
  })

  it('clears the account of a repository without a GitHub repository', async () => {
    const repository = createRepository(
      'enterprise',
      false,
      enterprise.endpoint
    )
    const view = await renderSettings(repository)
    assert.strictEqual(
      accountSelect().textContent,
      '@enterprise (enterprise.example.com)'
    )
    chooseAccount('未关联账户')
    save()
    await waitFor(() =>
      assert.strictEqual(view.onDismissed.mock.callCount(), 1)
    )
    assert.deepStrictEqual(
      view.updateRepositoryAccount.mock.calls[0].arguments,
      [repository, null]
    )
  })

  it('hides the selector for unassigned non-GitHub repositories without accounts', async () => {
    await renderSettings(createRepository(null, false), [])
    assert.strictEqual(screen.queryByRole('button', { name: /账户/ }), null)
  })
})

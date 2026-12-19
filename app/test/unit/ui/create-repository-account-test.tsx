import assert from 'node:assert'
import { describe, it, TestContext } from 'node:test'
import { join } from 'node:path'
import * as React from 'react'

import { Account } from '../../../src/models/account'
import { Repository } from '../../../src/models/repository'
import { CreateRepository } from '../../../src/ui/add-repository/create-repository'
import type { Dispatcher } from '../../../src/ui/dispatcher'
import { pathExists } from '../../../src/lib/path-exists'
import { createTempDirectory } from '../../helpers/temp'
import { fireEvent, render, screen, waitFor } from '../../helpers/ui/render'

const alice = new Account(
  'alice',
  'https://api.github.com',
  'alice-token',
  [],
  '',
  1,
  ''
)
const carol = new Account(
  'carol',
  'https://ghe.example.com/api/v3',
  'carol-token',
  [],
  '',
  2,
  ''
)

/** Reports a fixed size so the virtualized account list renders its rows. */
class SizedResizeObserver implements ResizeObserver {
  public constructor(private readonly callback: ResizeObserverCallback) {}

  public observe(target: Element) {
    Object.defineProperty(target, 'offsetWidth', { value: 300 })
    Object.defineProperty(target, 'offsetHeight', { value: 300 })
    const contentRect = new DOMRectReadOnly(0, 0, 300, 300)
    this.callback(
      [
        {
          target,
          contentRect,
          borderBoxSize: [],
          contentBoxSize: [],
          devicePixelContentBoxSize: [],
        },
      ],
      this
    )
  }

  public unobserve() {}

  public disconnect() {}
}

async function renderCreateRepository(
  t: TestContext,
  accounts: ReadonlyArray<Account>
) {
  const originalResizeObserver = window.ResizeObserver
  Object.assign(window, { ResizeObserver: SizedResizeObserver })
  t.after(() => {
    Object.assign(window, { ResizeObserver: originalResizeObserver })
  })
  const electron = await import('electron')
  const originalSend = electron.ipcRenderer.send
  electron.ipcRenderer.send = () => {}
  t.after(() => {
    electron.ipcRenderer.send = originalSend
  })

  const fullPath = join(await createTempDirectory(t), 'new-repository')
  const added = new Repository(fullPath, 1, null, false)
  const assignedBeforeFiles = new Array<boolean>()
  const updateRepositoryAccount = t.mock.fn<
    Dispatcher['updateRepositoryAccount']
  >(async (repository, login, endpoint) => {
    assignedBeforeFiles.push(
      !(await pathExists(join(fullPath, '.gitattributes')))
    )
    return new Repository(
      repository.path,
      repository.id,
      null,
      false,
      null,
      {},
      false,
      undefined,
      undefined,
      login,
      endpoint ?? null
    )
  })
  const selectRepository = t.mock.fn<Dispatcher['selectRepository']>(
    async () => null
  )
  const postError = t.mock.fn<Dispatcher['postError']>(async () => {})
  const dispatcher: Pick<
    Dispatcher,
    | 'createRepository'
    | 'addRepositories'
    | 'updateRepositoryAccount'
    | 'selectRepository'
    | 'closeFoldout'
    | 'recordCreateRepository'
    | 'postError'
  > = {
    createRepository: async (_, operation) => operation(),
    addRepositories: async () => [added],
    updateRepositoryAccount,
    selectRepository,
    closeFoldout: async () => {},
    recordCreateRepository: async () => {},
    postError,
  }
  const onDismissed = t.mock.fn()
  const view = render(
    <CreateRepository
      dispatcher={dispatcher as Dispatcher}
      onDismissed={onDismissed}
      initialPath={fullPath}
      isTopMost={true}
      accounts={accounts}
    />
  )
  const createButton = await waitFor(() => {
    const button = screen.getByRole('button', {
      name: '创建仓库',
      hidden: true,
    })
    assert.ok(button instanceof HTMLButtonElement)
    assert.strictEqual(button.disabled, false)
    return button
  })
  const create = async () => {
    fireEvent.click(createButton)
    await waitFor(() => assert.strictEqual(onDismissed.mock.callCount(), 1))
  }

  return {
    view,
    added,
    create,
    updateRepositoryAccount,
    assignedBeforeFiles,
    selectRepository,
    postError,
  }
}

function pickerText(container: HTMLElement) {
  return container.querySelector('.account-picker .account')?.textContent
}

describe('Create Repository account picker', () => {
  it('defaults to no account without commit name or email controls', async t => {
    const { view } = await renderCreateRepository(t, [alice, carol])
    assert.strictEqual(pickerText(view.container), '无账户')
    assert.strictEqual(screen.queryByLabelText(/邮箱|email/i), null)
    assert.strictEqual(
      screen.queryByLabelText(/作者|提交者|author|committer/i),
      null
    )
  })

  it('hides the account picker when no account is signed in', async t => {
    const { view } = await renderCreateRepository(t, [])
    assert.strictEqual(view.container.querySelector('.account-picker'), null)
  })

  it('creates a repository without ignore or license templates', async t => {
    const h = await renderCreateRepository(t, [])
    assert.strictEqual(screen.queryByLabelText('.gitignore 模板'), null)
    assert.strictEqual(screen.queryByLabelText('许可证'), null)

    await h.create()
    assert.strictEqual(h.postError.mock.callCount(), 0)
    assert.ok(await pathExists(join(h.added.path, '.gitattributes')))
    assert.ok(!(await pathExists(join(h.added.path, '.gitignore'))))
    assert.ok(!(await pathExists(join(h.added.path, 'LICENSE'))))
  })

  it('creates an unassociated repository with no account selected', async t => {
    const h = await renderCreateRepository(t, [alice, carol])
    await h.create()
    assert.strictEqual(h.updateRepositoryAccount.mock.callCount(), 0)
    assert.strictEqual(h.postError.mock.callCount(), 0)
    assert.strictEqual(h.selectRepository.mock.calls[0].arguments[0], h.added)
    assert.strictEqual(h.added.login, null)
  })

  it('associates the repository with the selected account before writing its files', async t => {
    const h = await renderCreateRepository(t, [alice, carol])
    fireEvent.click(screen.getByRole('button', { name: '账户', hidden: true }))
    fireEvent.click(
      await waitFor(() =>
        screen.getByRole('option', { name: /@carol/, hidden: true })
      )
    )
    await waitFor(() =>
      assert.strictEqual(
        pickerText(h.view.container),
        '@carol - ghe.example.com'
      )
    )
    await h.create()
    assert.strictEqual(h.postError.mock.callCount(), 0)
    assert.deepStrictEqual(h.updateRepositoryAccount.mock.calls[0].arguments, [
      h.added,
      'carol',
      carol.endpoint,
    ])
    assert.deepStrictEqual(h.assignedBeforeFiles, [true])
    const selected = h.selectRepository.mock.calls[0].arguments[0]
    assert.ok(selected instanceof Repository)
    assert.strictEqual(selected.login, 'carol')
    assert.strictEqual(selected.accountEndpoint, carol.endpoint)
  })

  it('returns to no account after choosing one', async t => {
    const h = await renderCreateRepository(t, [alice, carol])
    fireEvent.click(screen.getByRole('button', { name: '账户', hidden: true }))
    fireEvent.click(
      await waitFor(() =>
        screen.getByRole('option', { name: /@alice/, hidden: true })
      )
    )
    fireEvent.click(screen.getByRole('button', { name: '账户', hidden: true }))
    fireEvent.click(
      await waitFor(() =>
        screen.getByRole('option', { name: '无账户', hidden: true })
      )
    )
    await waitFor(() =>
      assert.strictEqual(pickerText(h.view.container), '无账户')
    )
    await h.create()
    assert.strictEqual(h.updateRepositoryAccount.mock.callCount(), 0)
  })
})

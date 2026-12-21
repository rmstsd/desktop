import assert from 'node:assert'
import { before, beforeEach, describe, it, mock } from 'node:test'
import * as Path from 'path'

import type { RepositoryType } from '../../../src/lib/git/rev-parse'
import { Repository } from '../../../src/models/repository'
import type { Dispatcher } from '../../../src/ui/dispatcher'
import { fireEvent, render, screen, waitFor, within } from '../../helpers/ui/render'

const unsafePath = Path.resolve('repository with spaces')
const requestedPath = Path.join(unsafePath, 'subdirectory')
const repository = new Repository(requestedPath, 1, null, true)

const getRepositoryType = mock.fn(
  async (_path: string): Promise<RepositoryType> => ({
    kind: 'unsafe',
    path: unsafePath,
  })
)
const addSafeDirectory = mock.fn(async (_path: string) => {})

before(() => {
  mock.module('../../../src/lib/git/index.ts', {
    namedExports: { getRepositoryType, addSafeDirectory },
  })
  mock.module('../../../src/ui/main-process-proxy.ts', {
    namedExports: {
      sendDialogDidOpen: () => {},
      showOpenDialog: async () => null,
    },
  })
})

function createDispatcher() {
  const postError = mock.fn((_error: unknown) => {})
  const refreshRepository = mock.fn(async (_repository: Repository) => {})
  const addRepositories = mock.fn(async (_paths: ReadonlyArray<string>) => [])

  return {
    postError,
    refreshRepository,
    addRepositories,
    dispatcher: {
      postError,
      refreshRepository,
      addRepositories,
    } as unknown as Dispatcher,
  }
}

function returnRegularRepositoryAfterTrust() {
  getRepositoryType.mock.mockImplementationOnce(
    async () => ({
      kind: 'regular',
      topLevelWorkingDirectory: unsafePath,
      gitDir: Path.join(unsafePath, '.git'),
    }),
    1
  )
}

beforeEach(() => {
  getRepositoryType.mock.resetCalls()
  addSafeDirectory.mock.resetCalls()
  addSafeDirectory.mock.mockImplementation(async () => {})
})

describe('AddExistingRepository directory exceptions', () => {
  for (const kind of ['bare', 'missing'] as const) {
    it(`explains why a ${kind} repository cannot be added`, async () => {
      getRepositoryType.mock.mockImplementationOnce(async () => ({ kind }))
      const { dispatcher, addRepositories } = createDispatcher()
      const { AddExistingRepository } = await import(
        '../../../src/ui/add-repository/add-existing-repository'
      )
      render(
        <AddExistingRepository
          dispatcher={dispatcher}
          path={requestedPath}
          onDismissed={() => {}}
        />
      )

      assert.ok(screen.getByText('添加本地仓库'))
      assert.ok(screen.getByLabelText('本地路径'))
      assert.ok(screen.getByRole('button', { name: '取消', hidden: true }))
      fireEvent.click(
        screen.getByRole('button', { name: '添加仓库', hidden: true })
      )
      const alert = await screen.findByRole('alert', { hidden: true })
      assert.match(
        alert.textContent ?? '',
        kind === 'bare' ? /暂不支持裸仓库/ : /此目录似乎不是 Git 仓库/
      )
      const createButton = screen.queryByRole('button', {
        name: '新建仓库',
        hidden: true,
      })
      assert.strictEqual(createButton !== null, kind === 'missing')
      assert.strictEqual(addRepositories.mock.callCount(), 0)
    })
  }

  it('accepts a repository path enclosed in double quotes', async () => {
    getRepositoryType.mock.mockImplementationOnce(async () => ({
      kind: 'regular',
      topLevelWorkingDirectory: requestedPath,
      gitDir: Path.join(requestedPath, '.git'),
    }))
    const dispatcher = createDispatcher()
    const onDismissed = mock.fn()
    const { AddExistingRepository } = await import(
      '../../../src/ui/add-repository/add-existing-repository'
    )

    render(
      <AddExistingRepository
        dispatcher={dispatcher.dispatcher}
        path={`"${requestedPath}"`}
        onDismissed={onDismissed}
      />
    )

    fireEvent.click(
      screen.getByRole('button', { name: '添加仓库', hidden: true })
    )

    await waitFor(() => {
      assert.deepStrictEqual(getRepositoryType.mock.calls[0].arguments, [
        requestedPath,
      ])
      assert.deepStrictEqual(
        dispatcher.addRepositories.mock.calls[0].arguments,
        [[requestedPath]]
      )
    })

    assert.strictEqual(onDismissed.mock.callCount(), 1)
  })

  async function renderUnsafeRepository() {
    const { AddExistingRepository } = await import(
      '../../../src/ui/add-repository/add-existing-repository'
    )
    const dispatcher = createDispatcher()
    const onDismissed = mock.fn()
    const view = render(
      <AddExistingRepository
        dispatcher={dispatcher.dispatcher}
        path={requestedPath}
        onDismissed={onDismissed}
      />
    )

    fireEvent.click(
      screen.getByRole('button', { name: '添加仓库', hidden: true })
    )
    const trustButton = await screen.findByRole('button', {
      name: '将此目录添加到例外列表',
      hidden: true,
    })
    assert.deepStrictEqual(getRepositoryType.mock.calls[0].arguments, [
      requestedPath,
    ])

    return { ...dispatcher, ...view, onDismissed, trustButton }
  }

  it('trusts the exact unsafe directory and revalidates the entered path', async () => {
    returnRegularRepositoryAfterTrust()
    const view = await renderUnsafeRepository()

    fireEvent.click(view.trustButton)

    assert.ok(view.container.querySelector('.dialog-header .spinner'))
    assert.deepStrictEqual(
      addSafeDirectory.mock.calls.map(c => c.arguments),
      [[unsafePath]]
    )
    assert.strictEqual(getRepositoryType.mock.callCount(), 1)

    await waitFor(() => {
      assert.ok(
        view.container.querySelector('.dialog-header .spinner') === null
      )
      assert.ok(
        screen.queryByRole('button', {
          name: '将此目录添加到例外列表',
          hidden: true,
        }) === null
      )
    })

    assert.deepStrictEqual(
      getRepositoryType.mock.calls.map(c => c.arguments),
      [[requestedPath], [requestedPath]]
    )
    assert.strictEqual(view.postError.mock.callCount(), 0)
    assert.strictEqual(view.addRepositories.mock.callCount(), 0)
    assert.strictEqual(view.onDismissed.mock.callCount(), 0)
  })

  it('posts a failed exception write and stops loading without revalidating', async () => {
    const error = new Error('Unable to write repository exception')
    addSafeDirectory.mock.mockImplementation(async () => {
      throw error
    })
    const view = await renderUnsafeRepository()

    fireEvent.click(view.trustButton)

    assert.ok(view.container.querySelector('.dialog-header .spinner'))
    await waitFor(() => {
      assert.deepStrictEqual(
        view.postError.mock.calls.map(c => c.arguments),
        [[error]]
      )
      assert.ok(
        view.container.querySelector('.dialog-header .spinner') === null
      )
    })

    assert.deepStrictEqual(
      addSafeDirectory.mock.calls.map(c => c.arguments),
      [[unsafePath]]
    )
    assert.strictEqual(getRepositoryType.mock.callCount(), 1)
    assert.ok(
      screen.getByRole('button', {
        name: '将此目录添加到例外列表',
        hidden: true,
      })
    )
    assert.strictEqual(view.addRepositories.mock.callCount(), 0)
    assert.strictEqual(view.onDismissed.mock.callCount(), 0)
  })
})

describe('MissingRepository directory exceptions', () => {
  async function renderUnsafeRepository() {
    const { MissingRepository } = await import(
      '../../../src/ui/missing-repository'
    )
    const dispatcher = createDispatcher()
    const view = render(
      <MissingRepository
        dispatcher={dispatcher.dispatcher}
        repository={repository}
      />
    )
    const trustButton = await screen.findByRole('button', {
      name: '信任仓库',
    })
    assert.deepStrictEqual(getRepositoryType.mock.calls[0].arguments, [
      requestedPath,
    ])

    return { ...dispatcher, ...view, trustButton }
  }

  it('trusts the exact unsafe directory and refreshes after rechecking the repository', async () => {
    returnRegularRepositoryAfterTrust()
    const view = await renderUnsafeRepository()

    fireEvent.click(view.trustButton)

    assert.strictEqual(view.trustButton.getAttribute('aria-disabled'), 'true')
    assert.ok(within(view.trustButton).getByRole('status'))
    assert.strictEqual(getRepositoryType.mock.callCount(), 1)
    assert.strictEqual(view.refreshRepository.mock.callCount(), 0)

    await waitFor(() => {
      assert.strictEqual(view.trustButton.hasAttribute('aria-disabled'), false)
      assert.strictEqual(within(view.trustButton).queryByRole('status'), null)
      assert.deepStrictEqual(
        view.refreshRepository.mock.calls.map(c => c.arguments),
        [[repository]]
      )
    })

    assert.deepStrictEqual(
      addSafeDirectory.mock.calls.map(c => c.arguments),
      [[unsafePath]]
    )
    assert.deepStrictEqual(
      getRepositoryType.mock.calls.map(c => c.arguments),
      [[requestedPath], [requestedPath]]
    )
    assert.strictEqual(view.postError.mock.callCount(), 0)
  })

  it('posts a failed exception write and enables retry without rechecking or refreshing', async () => {
    const error = new Error('Unable to write repository exception')
    addSafeDirectory.mock.mockImplementation(async () => {
      throw error
    })
    const view = await renderUnsafeRepository()

    fireEvent.click(view.trustButton)

    assert.strictEqual(view.trustButton.getAttribute('aria-disabled'), 'true')
    assert.ok(within(view.trustButton).getByRole('status'))
    await waitFor(() => {
      assert.deepStrictEqual(
        view.postError.mock.calls.map(c => c.arguments),
        [[error]]
      )
      assert.strictEqual(view.trustButton.hasAttribute('aria-disabled'), false)
      assert.strictEqual(within(view.trustButton).queryByRole('status'), null)
    })

    assert.deepStrictEqual(
      addSafeDirectory.mock.calls.map(c => c.arguments),
      [[unsafePath]]
    )
    assert.strictEqual(getRepositoryType.mock.callCount(), 1)
    assert.strictEqual(view.refreshRepository.mock.callCount(), 0)
  })
})

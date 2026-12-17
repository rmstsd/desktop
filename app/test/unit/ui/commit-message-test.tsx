import { fireEvent, render, screen, waitFor } from '../../helpers/ui/render'
import assert from 'node:assert'
import { afterEach, describe, it, type TestContext } from 'node:test'
import * as React from 'react'
import { ipcRenderer } from 'electron'

import { Account } from '../../../src/models/account'
import { setupEmptyRepository } from '../../helpers/repositories'
import { git } from '../../../src/lib/git'
import { DefaultCommitMessage } from '../../../src/models/commit-message'
import { Commit, ICommitContext } from '../../../src/models/commit'
import { CommitIdentity } from '../../../src/models/commit-identity'
import { GitHubRepository } from '../../../src/models/github-repository'
import { Owner } from '../../../src/models/owner'
import { RepoRulesInfo } from '../../../src/models/repo-rules'
import { Repository } from '../../../src/models/repository'
import { Popup, PopupType } from '../../../src/models/popup'
import { CommitMessage } from '../../../src/ui/changes/commit-message'
import { CommitOptions } from '../../../src/lib/app-state'
import { AssistedCommitRunState } from '../../../src/models/assisted-commit-run'
import { ErrorWithMetadata } from '../../../src/lib/error-with-metadata'
import { ISerializableMenuItem } from '../../../src/lib/menu-item'
import { storeCommitMode } from '../../../src/lib/stores/helpers/commit-mode-storage'

const SkipHooksLabel = '跳过 Git 钩子'
const SignOffLabel = '添加 Signed-off-by 签署行'
const AllowEmptyLabel = '允许空提交'

type CommitMessageProps = React.ComponentProps<typeof CommitMessage>
function createAccount(features?: ReadonlyArray<string>) {
  return new Account(
    'mona',
    'https://api.github.com',
    'token',
    [],
    '',
    1,
    'Mona Lisa',
    'free',
    'https://copilot-proxy.githubusercontent.com',
    true,
    features
  )
}

function createRepository() {
  const owner = new Owner('octocat', 'https://api.github.com', 1)
  const gitHubRepository = new GitHubRepository(
    'desktop',
    owner,
    99,
    false,
    'https://github.com/octocat/desktop'
  )

  return new Repository('/tmp/desktop-fixture', 123, gitHubRepository, false)
}

/**
 * Rendering the component reads the repository's Git config, so it must
 * point to an existing Git repository. The working directory of the test
 * runner is the Desktop repository itself, which is only read from.
 */
function createMountableRepository() {
  const { gitHubRepository } = createRepository()
  return new Repository(process.cwd(), 123, gitHubRepository, false)
}

function createProps(
  overrides: Partial<CommitMessageProps> = {}
): CommitMessageProps {
  const account = createAccount()
  const repository = createRepository()

  return {
    onCreateCommit: async () => false,
    branch: 'main',
    commitAuthor: null,
    anyFilesSelected: true,
    filesToBeCommittedCount: 1,
    showPromptForCommittingFileHiddenByFilter: false,
    isShowingModal: false,
    isShowingFoldout: false,
    anyFilesAvailable: true,
    focusCommitMessage: false,
    commitMessage: DefaultCommitMessage,
    repository,
    repositoryAccount: null,
    autocompletionProviders: [],
    isCommitting: false,
    hookProgress: null,
    onShowCommitProgress: undefined,
    commitToAmend: null,
    placeholder: 'Summary',
    prepopulateCommitSummary: false,
    showBranchProtected: false,
    repoRulesInfo: new RepoRulesInfo(),
    aheadBehind: null,
    showNoWriteAccess: false,
    showInputLabels: false,
    coAuthors: [],
    shouldNudge: false,
    commitSpellcheckEnabled: false,
    showCommitLengthWarning: false,
    mostRecentLocalCommit: null,
    onConfirmCommitWithUnknownCoAuthors: () => {},
    onCommitMessageFocusSet: () => {},
    onRefreshAuthor: () => {},
    onUpdateCommitEmail: async () => {},
    onShowPopup: () => {},
    onShowFoldout: () => {},
    onCommitSpellcheckEnabledChanged: () => {},
    onStopAmending: () => {},
    onShowCreateForkDialog: () => {},
    accounts: [account],
    skipCommitHooks: false,
    signOffCommits: false,
    allowEmptyCommit: false,
    showAllowEmptyCommitOption: true,
    onUpdateCommitOptions: () => {},
    ...overrides,
  }
}

afterEach(() => {
  localStorage.clear()
})

describe('CommitMessage', () => {
  it('keeps the compact sidebar focused on the summary and accepts the commit shortcut', () => {
    const commits = new Array<ICommitContext>()
    const props = createProps({
      summaryOnly: true,
      repository: createMountableRepository(),
      focusCommitMessage: true,
      onCreateCommit: async context => {
        commits.push(context)
        return false
      },
    })
    const view = render(<CommitMessage {...props} />)
    const summary = screen.getByRole('combobox', { name: '提交摘要' })
    assert.strictEqual(document.activeElement, summary)
    assert.strictEqual(view.container.querySelector('.description-field'), null)
    assert.strictEqual(view.container.querySelector('textarea'), null)
    assert.strictEqual(screen.queryByText('查看说明'), null)
    assert.ok(screen.getByRole('button', { name: '配置提交选项' }))
    fireEvent.change(summary, { target: { value: 'New summary' } })
    fireEvent.keyDown(summary, {
      key: 'Enter',
      ctrlKey: !__DARWIN__,
      metaKey: __DARWIN__,
    })
    assert.strictEqual(commits.length, 1)
    assert.strictEqual(commits[0].summary, 'New summary')
    assert.strictEqual(commits[0].description, '')
  })

  it('lets users review and edit an existing commit body without an inline description field', () => {
    const commits = new Array<ICommitContext>()
    const props = createProps({
      summaryOnly: true,
      repository: createMountableRepository(),
      commitMessage: {
        summary: 'Restored draft',
        description: 'Original body',
        generatedByCopilot: true,
        timestamp: 1,
      },
      onCreateCommit: async context => {
        commits.push(context)
        return false
      },
    })
    const view = render(<CommitMessage {...props} />)
    assert.strictEqual(view.container.querySelector('textarea'), null)
    fireEvent.click(screen.getByRole('button', { name: '查看说明' }))
    const editor = screen.getByRole('textbox', { name: '提交说明' })
    assert.ok(editor instanceof HTMLTextAreaElement)
    assert.strictEqual(editor.value, 'Original body')
    fireEvent.change(editor, { target: { value: '' } })
    assert.strictEqual(editor.isConnected, true)
    fireEvent.change(editor, { target: { value: 'Updated body' } })
    fireEvent.click(screen.getByRole('button', { name: '完成' }))
    assert.strictEqual(view.container.querySelector('textarea'), null)
    fireEvent.click(
      screen.getByRole('button', { name: '提交 1 个文件到 main' })
    )
    assert.strictEqual(commits.length, 1)
    assert.strictEqual(commits[0].description, 'Updated body')
    assert.strictEqual(commits[0].messageGeneratedByCopilot, false)
  })

  it('checks managed email attribution and updates the account rather than suggesting Git configuration', async () => {
    const account = createAccount()
    const original = createRepository()
    const repository = new Repository(
      original.path,
      original.id,
      original.gitHubRepository,
      false,
      null,
      {},
      false,
      undefined,
      undefined,
      account.login
    )
    let updatedEmail = ''
    let popup: Popup | undefined
    const initial = createProps({
      repository,
      repositoryAccount: account,
      commitIdentityMode: 'desktop',
      commitAuthor: new CommitIdentity(
        'Custom name',
        'custom@example.com',
        new Date()
      ),
      onUpdateCommitEmail: async email => {
        updatedEmail = email
      },
      onShowPopup: value => {
        popup = value
      },
    })
    const view = render(<CommitMessage {...initial} />)
    fireEvent.click(
      screen.getByRole('button', {
        name: '提交可能无法正确关联到你的账户。查看警告。',
      })
    )
    assert.ok(screen.getByText(/此账户提交身份中的邮箱/))
    fireEvent.click(screen.getByRole('button', { name: '更新邮箱' }))
    await waitFor(() =>
      assert.strictEqual(updatedEmail, '1+mona@users.noreply.github.com')
    )

    view.rerender(
      <CommitMessage {...initial} repositoryAccount={null} accounts={[]} />
    )
    fireEvent.click(screen.getByRole('button', { name: '查看提交作者信息' }))
    assert.ok(screen.getByText(/请登录以确认此邮箱/))
    fireEvent.click(
      screen.getByRole('button', {
        name: '编辑账户的提交身份',
      })
    )
    assert.strictEqual(popup?.type, PopupType.Preferences)
  })

  it('keeps Git attribution controls for unassigned repositories in managed mode', async t => {
    const repository = await setupEmptyRepository(t)
    await git(
      ['config', '--local', 'user.email', 'git@example.com'],
      repository.path,
      'setLocalEmail'
    )
    render(
      <CommitMessage
        {...createProps({
          repository,
          commitIdentityMode: 'desktop',
          commitAuthor: new CommitIdentity(
            'Git name',
            'git@example.com',
            new Date()
          ),
        })}
      />
    )
    fireEvent.click(screen.getByRole('button', { name: '查看提交作者信息' }))
    await waitFor(() =>
      assert.ok(screen.getByText(/修改此仓库的本地 Git 配置/))
    )
    assert.equal(screen.queryByText(/此仓库关联的账户/), null)
  })

  it(
    'clears the committed draft before automatic push and preserves edits made during push',
    { timeout: 30000 },
    async t => {
      const { writeFile } = await import('fs/promises')
      const { join } = await import('path')
      const { seed } = await import('../../helpers/assisted-commit')
      const { addBareRemote } = await import(
        '../../helpers/assisted-commit-push'
      )
      const { createAssistedCommitRunHarness } = await import(
        '../../helpers/assisted-commit-run'
      )
      const { deferred } = await import('../../helpers/copilot-assisted-commit')
      const source = await seed(t, { file: 'before\n' })
      await addBareRemote(t, source)
      await writeFile(join(source.path, 'file'), 'after\n')
      const h = await createAssistedCommitRunHarness(t)
      const repository = await h.register(source)
      h.dispatcher.setCommitMode(repository, 'manual')
      h.dispatcher.setPushAfterCommit(repository, true)
      const refresh = t.mock.method(h.appStore, '_refreshRepository')
      const started = deferred<void>()
      const finish = deferred<void>()
      const push = t.mock.method(h.appStore, '_push', async () => {
        started.resolve()
        await finish.promise
      })
      const commits: Promise<boolean>[] = []
      let completed = 0
      const view = render(
        <CommitMessage
          {...createProps({
            repository,
            commitMessage: {
              summary: 'First commit',
              description: 'First details',
              timestamp: Date.now(),
            },
            onCreateCommit: context => {
              const commit = h.dispatcher.commitIncludedChanges(
                repository,
                context
              )
              commits.push(commit)
              return commit
            },
            onSuccessfulCommitCreated: () => completed++,
          })}
        />
      )
      try {
        fireEvent.click(
          screen.getByRole('button', { name: '提交 1 个文件到 main' })
        )
        await started.promise
        const summary = screen.getByRole('combobox', { name: '提交摘要' })
        const description = screen.getByRole('combobox', {
          name: '提交说明',
        })
        assert.ok(summary instanceof HTMLInputElement)
        assert.ok(description instanceof HTMLTextAreaElement)
        assert.strictEqual(completed, 1)
        assert.strictEqual(summary.value, '')
        assert.strictEqual(description.value, '')
        fireEvent.change(summary, { target: { value: 'Next commit' } })
        fireEvent.change(description, { target: { value: 'Next details' } })
        finish.resolve()
        await Promise.all(push.mock.calls.map(call => call.result))
        await Promise.all(commits)
        assert.strictEqual(summary.value, 'Next commit')
        assert.strictEqual(description.value, 'Next details')
        assert.strictEqual(completed, 1)
      } finally {
        finish.resolve()
        await Promise.all(push.mock.calls.map(call => call.result))
        await Promise.all(commits)
        await Promise.all(refresh.mock.calls.map(call => call.result))
        view.unmount()
      }
    }
  )

  describe('manual commits', () => {
    function renderForm(overrides: Partial<CommitMessageProps> = {}) {
      const props = createProps({
        repository: createMountableRepository(),
        ...overrides,
      })
      const view = render(<CommitMessage {...props} />)
      return {
        view,
        props,
        rerender: (nextProps: Partial<CommitMessageProps>) =>
          view.rerender(<CommitMessage {...props} {...nextProps} />),
      }
    }

    function captureCommits() {
      const requests = new Array<ICommitContext>()
      const onCreateCommit = async (context: ICommitContext) => {
        requests.push(context)
        return false
      }
      return { requests, onCreateCommit }
    }

    const draft = { ...DefaultCommitMessage, summary: 'Manual draft' }

    it('keeps the summary and single manual action for a previously assisted repository', () => {
      const repository = createMountableRepository()
      storeCommitMode(repository, 'copilot')
      const { requests, onCreateCommit } = captureCommits()
      const { view } = renderForm({
        repository,
        accounts: [createAccount(['desktop_copilot_assisted_commits'])],
        commitMessage: draft,
        onCreateCommit,
      })
      assert.ok(screen.getByRole('combobox', { name: '提交摘要' }))
      assert.strictEqual(
        screen.queryByRole('button', { name: '选择提交方式' }),
        null
      )
      assert.strictEqual(
        view.container.querySelector('.copilot-commit-panel'),
        null
      )
      assert.doesNotMatch(view.container.textContent ?? '', /Copilot/)
      fireEvent.click(
        screen.getByRole('button', { name: '提交 1 个文件到 main' })
      )
      assert.deepStrictEqual(
        requests.map(request => request.summary),
        [draft.summary]
      )
    })

    function createCommit() {
      const author = new CommitIdentity(
        'Mona Lisa',
        'mona@example.com',
        new Date()
      )
      return new Commit(
        'abc1234',
        'abc1234',
        'Summary',
        '',
        author,
        author,
        [],
        [],
        []
      )
    }

    it('does not offer commit modes when amending', () => {
      renderForm({
        commitToAmend: createCommit(),
      })

      assert.equal(screen.queryByRole('button', { name: '选择提交方式' }), null)
    })
    it('does not commit through the keyboard shortcut while busy', () => {
      let commits = 0
      renderForm({
        isCommitting: true,
        commitMessage: {
          summary: 'Draft',
          description: 'Keep this draft',
          timestamp: Date.now(),
        },
        onCreateCommit: async () => {
          commits++
          return false
        },
      })

      fireEvent.keyDown(window, {
        key: 'Enter',
        metaKey: __DARWIN__,
        ctrlKey: !__DARWIN__,
      })

      assert.strictEqual(commits, 0)
    })

    it('blocks commit shortcuts while the repository is locked', () => {
      const { requests, onCreateCommit } = captureCommits()
      const { rerender } = renderForm({
        repositoryMutationBlocked: true,
        commitMessage: draft,
        onCreateCommit,
      })
      const shortcut = () =>
        fireEvent.keyDown(window, {
          key: 'Enter',
          metaKey: __DARWIN__,
          ctrlKey: !__DARWIN__,
        })
      shortcut()
      assert.strictEqual(requests.length, 0)
      rerender({ repositoryMutationBlocked: false })
      shortcut()
      assert.strictEqual(requests.length, 1)
    })
    it('allows an empty commit when explicitly enabled', () => {
      const { requests, onCreateCommit } = captureCommits()
      renderForm({
        commitMessage: draft,
        onCreateCommit,
        anyFilesSelected: false,
        filesToBeCommittedCount: 0,
        allowEmptyCommit: true,
      })
      fireEvent.click(screen.getByRole('button', { name: '提交到 main' }))
      assert.strictEqual(requests.length, 1)
    })

    for (const hasFiles of [true, false]) {
      it(`omits manual message generation ${
        hasFiles ? 'with' : 'without'
      } selected files for a Copilot account`, t => {
        const { menus } = captureOptionsMenu(t)
        const { view } = renderForm({
          anyFilesSelected: hasFiles,
          filesToBeCommittedCount: hasFiles ? 1 : 0,
        })

        assert.strictEqual(
          view.container.querySelector('.copilot-button'),
          null
        )
        assert.strictEqual(
          screen.queryByRole('button', { name: /使用 Copilot 生成提交说明/ }),
          null
        )
        assert.strictEqual(
          screen.queryByRole('button', { name: '选择提交方式' }),
          null
        )

        const form = view.container.querySelector('.commit-message-component')
        assert.ok(form)
        fireEvent.contextMenu(form)
        assert.strictEqual(menus.length, 0)
        for (const name of ['提交摘要', '提交说明']) {
          fireEvent.contextMenu(screen.getByRole('combobox', { name }))
        }
        assert.strictEqual(menus.length, 2)
        for (const menu of menus) {
          assert.strictEqual(menu[0].role, 'editMenu')
          assert.ok(menu.some(item => item.label === '启用提交拼写检查'))
          assert.ok(menu.every(item => !item.label?.includes('Copilot')))
        }
      })
    }

    it('accepts newer generated messages without overwriting a newer manually edited draft', () => {
      const { rerender } = renderForm({
        commitMessage: {
          summary: 'Initial title',
          description: 'Initial body',
          timestamp: 1,
        },
      })
      rerender({
        commitMessage: {
          summary: 'Generated title',
          description: 'Generated body',
          timestamp: 2,
          generatedByCopilot: true,
        },
      })
      const summary = screen.getByRole('combobox', { name: '提交摘要' })
      const description = screen.getByRole('combobox', {
        name: '提交说明',
      })
      assert.ok(summary instanceof HTMLInputElement)
      assert.ok(description instanceof HTMLTextAreaElement)
      assert.strictEqual(summary.value, 'Generated title')
      assert.strictEqual(description.value, 'Generated body')

      fireEvent.change(summary, { target: { value: 'Edited title' } })
      rerender({
        commitMessage: {
          summary: 'Stale title',
          description: 'Stale body',
          timestamp: 3,
        },
      })
      assert.strictEqual(summary.value, 'Edited title')
      assert.strictEqual(description.value, 'Generated body')
    })

    for (const enforced of [true, 'bypass'] as const) {
      it(`checks the author email rule with enforcement ${enforced}`, async () => {
        const rules = new RepoRulesInfo()
        rules.commitAuthorEmailPatterns.push({
          enforced,
          matcher: email => email.endsWith('@company.example'),
          humanDescription: 'must end with "@company.example"',
          rulesetId: 1,
        })
        const { requests, onCreateCommit } = captureCommits()
        const { rerender } = renderForm({
          repoRulesInfo: rules,
          repositoryAccount: createAccount(),
          commitAuthor: new CommitIdentity(
            'Mona Lisa',
            'personal@example.com',
            new Date()
          ),
          commitMessage: draft,
          onCreateCommit,
        })
        const submit = screen.getByRole('button', {
          name: '提交 1 个文件到 main',
        })
        await waitFor(() =>
          assert.ok(screen.getByRole('button', { name: /查看警告/ }))
        )
        fireEvent.click(submit)
        assert.strictEqual(requests.length, enforced === true ? 0 : 1)
        if (enforced === true) {
          rerender({
            commitAuthor: new CommitIdentity(
              'Mona Lisa',
              'mona@company.example',
              new Date()
            ),
          })
          await waitFor(() =>
            assert.strictEqual(submit.getAttribute('aria-disabled'), null)
          )
          fireEvent.click(submit)
          assert.strictEqual(requests.length, 1)
        }
      })
    }

    function captureOptionsMenu(t: TestContext) {
      const menus = new Array<ReadonlyArray<ISerializableMenuItem>>()
      let selectedLabel: string | null = null
      t.mock.method(
        ipcRenderer,
        'invoke',
        async (
          channel: string,
          items: ReadonlyArray<ISerializableMenuItem>
        ) => {
          assert.strictEqual(channel, 'show-contextual-menu')
          menus.push(items)
          const index = items.findIndex(item => item.label === selectedLabel)
          return index < 0 ? null : [index]
        }
      )
      return {
        menus,
        select: (label: string) => {
          selectedLabel = label
          fireEvent.click(
            screen.getByRole('button', {
              name: '配置提交选项',
            })
          )
        },
      }
    }

    it('offers only commit options in the compact menu', async t => {
      const { menus, select } = captureOptionsMenu(t)
      const updates = new Array<Partial<CommitOptions>>()
      const { props } = renderForm({
        summaryOnly: true,
        onUpdateCommitOptions: (repository, options) => {
          assert.strictEqual(repository, props.repository)
          updates.push(options)
        },
      })
      assert.ok(
        screen
          .getByRole('button', {
            name: '配置提交选项',
          })
          .closest('.action-bar')
      )
      const labels = [SkipHooksLabel, SignOffLabel, AllowEmptyLabel]
      for (const label of labels) {
        select(label)
      }
      assert.deepStrictEqual(
        menus[0].map(item => item.label),
        labels
      )
      await waitFor(() =>
        assert.deepStrictEqual(updates, [
          { skipCommitHooks: true },
          { signOffCommits: true },
          { allowEmptyCommit: true },
        ])
      )
      assert.strictEqual(
        screen.queryByRole('button', {
          name: '使用 Copilot 生成提交说明',
        }),
        null
      )
    })

    it('preserves checked options and manual action-bar behavior', async t => {
      const { menus, select } = captureOptionsMenu(t)
      const updates = new Array<Partial<CommitOptions>>()
      renderForm({
        skipCommitHooks: true,
        signOffCommits: true,
        allowEmptyCommit: true,
        onUpdateCommitOptions: (_repository, options) => updates.push(options),
      })
      const manual = screen.getByRole('button', {
        name: '配置提交选项',
      })
      assert.ok(manual.closest('.manual-commit-fields .action-bar'))
      select(SignOffLabel)
      await waitFor(() =>
        assert.deepStrictEqual(updates, [{ signOffCommits: false }])
      )
      assert.deepStrictEqual(
        menus[0].map(item => ({ label: item.label, checked: item.checked })),
        [SkipHooksLabel, SignOffLabel, AllowEmptyLabel].map(label => ({
          label,
          checked: true,
        }))
      )
    })

    it('omits co-author controls and menu actions from the manual commit form', t => {
      const { menus } = captureOptionsMenu(t)
      const { view } = renderForm({ summaryOnly: true })
      const form = view.container.querySelector('.commit-message-component')
      assert.ok(form)
      assert.strictEqual(
        screen.queryByRole('button', { name: /共同作者/ }),
        null
      )
      assert.strictEqual(
        screen.queryByRole('combobox', { name: /共同作者/ }),
        null
      )
      fireEvent.contextMenu(form)
      assert.strictEqual(menus.length, 0)
      fireEvent.contextMenu(screen.getByRole('combobox', { name: '提交摘要' }))
      assert.strictEqual(menus.length, 1)
      assert.ok(menus[0].every(item => !item.label?.includes('共同作者')))
      assert.strictEqual(menus[0][0].role, 'editMenu')
    })

    it('shows the repository push checkbox and freezes it while busy', async t => {
      const { menus, select } = captureOptionsMenu(t)
      const choices: boolean[] = []
      const { rerender } = renderForm({
        pushAfterCommit: true,
        onPushAfterCommitChanged: enabled => choices.push(enabled),
      })
      select('提交后推送')
      await waitFor(() => assert.deepStrictEqual(choices, [false]))
      const item = menus[0].find(item => item.label === '提交后推送')
      assert.ok(item)
      assert.strictEqual(item.type, 'checkbox')
      assert.strictEqual(item.checked, true)
      rerender({ isCommitting: true })
      const button = screen.getByRole('button', {
        name: '配置提交选项',
      })
      assert.strictEqual(button.getAttribute('aria-disabled'), 'true')
      fireEvent.click(button)
      assert.strictEqual(menus.length, 1)
      rerender({ isCommitting: false })
      select('提交后推送')
      await waitFor(() => assert.strictEqual(menus.length, 2))
      assert.strictEqual(
        menus[1].some(item => item.label === '提交后推送'),
        true
      )
      await waitFor(() => assert.deepStrictEqual(choices, [false, false]))
      rerender({
        pushAfterCommit: false,
      })
      select('提交后推送')
      assert.strictEqual(
        menus[2].find(item => item.label === '提交后推送')?.checked,
        false
      )
      await waitFor(() => assert.deepStrictEqual(choices, [false, false, true]))
      rerender({ canPushAfterCommit: false })
      select('提交后推送')
      assert.strictEqual(
        menus[3].find(item => item.label === '提交后推送')?.enabled,
        false
      )
      assert.deepStrictEqual(choices, [false, false, true])
    })
    it('preserves existing co-author trailers in manual commits', () => {
      const { requests, onCreateCommit } = captureCommits()
      renderForm({
        commitMessage: draft,
        onCreateCommit,
        coAuthors: [
          {
            kind: 'known',
            name: 'Mona Lisa',
            email: 'mona@example.com',
            username: 'mona',
          },
        ],
      })
      assert.strictEqual(
        screen.queryByRole('combobox', { name: /共同作者/ }),
        null
      )
      fireEvent.click(
        screen.getByRole('button', {
          name: '提交 1 个文件到 main',
        })
      )
      assert.deepStrictEqual(requests[0].trailers, [
        {
          token: 'Co-Authored-By',
          value: 'Mona Lisa <mona@example.com>',
        },
      ])
    })

    it('preserves option availability for local repositories and contexts without empty commits', async t => {
      const { menus, select } = captureOptionsMenu(t)
      renderForm({
        repository: new Repository(process.cwd(), 123, null, false),
        showAllowEmptyCommitOption: false,
      })
      select(SignOffLabel)
      await waitFor(() => assert.strictEqual(menus.length, 1))
      assert.deepStrictEqual(
        menus[0].map(item => item.label),
        [SkipHooksLabel, SignOffLabel]
      )
    })

    it('rejects an option selection if the operation becomes busy while the native menu is open', async t => {
      let resolveSelection:
        | ((indices: ReadonlyArray<number> | null) => void)
        | null = null
      const selection = new Promise<ReadonlyArray<number> | null>(resolve => {
        resolveSelection = resolve
      })
      const updates = new Array<Partial<CommitOptions>>()
      let signOffIndex = -1
      t.mock.method(
        ipcRenderer,
        'invoke',
        (channel: string, items: ReadonlyArray<ISerializableMenuItem>) => {
          assert.strictEqual(channel, 'show-contextual-menu')
          signOffIndex = items.findIndex(item => item.label === SignOffLabel)
          return selection
        }
      )
      const { rerender } = renderForm({
        onUpdateCommitOptions: (_repository, options) => updates.push(options),
      })
      fireEvent.click(
        screen.getByRole('button', {
          name: '配置提交选项',
        })
      )
      assert.ok(signOffIndex >= 0)
      rerender({
        assistedCommitState: {
          kind: 'analyzing',
          runId: 'prior-operation',
          cancelRequested: false,
        },
      })
      assert.ok(resolveSelection)
      const finishSelection: (indices: ReadonlyArray<number> | null) => void =
        resolveSelection
      finishSelection([signOffIndex])
      await new Promise<void>(resolve => setImmediate(resolve))
      assert.deepStrictEqual(updates, [])
    })

    it('cancels a queued description scroll check on unmount', t => {
      let lastFrameID = 0
      const frames = t.mock.method(
        globalThis,
        'requestAnimationFrame',
        () => ++lastFrameID
      )
      const cancel = t.mock.method(globalThis, 'cancelAnimationFrame', () => {})
      const { view } = renderForm()
      const beforeScroll = frames.mock.calls.length
      fireEvent.scroll(
        screen.getByRole('combobox', {
          name: '提交说明',
        })
      )
      assert.strictEqual(frames.mock.calls.length, beforeScroll + 1)
      const pendingFrameID = lastFrameID
      view.unmount()
      assert.ok(
        cancel.mock.calls.some(call => call.arguments[0] === pendingFrameID)
      )
    })

    it('announces a successful manual commit after a settled assisted error', async t => {
      const state: AssistedCommitRunState = {
        kind: 'error',
        runId: 'stopped-run',
        retry: null,
        settling: false,
        selectionNeedsReview: false,
        error: new ErrorWithMetadata(new Error('Planning stopped'), {}),
      }
      const onCreateCommit = t.mock.fn(async () => true)
      const harness = renderForm({
        assistedCommitState: state,
        commitMessage: {
          ...DefaultCommitMessage,
          summary: 'Manual commit after planning stopped',
        },
        onCreateCommit,
      })
      fireEvent.click(
        screen.getByRole('button', {
          name: '提交 1 个文件到 main',
          exact: true,
        })
      )
      await waitFor(() =>
        assert.strictEqual(onCreateCommit.mock.callCount(), 1)
      )
      const commit = createCommit()
      harness.rerender({
        assistedCommitState: state,
        mostRecentLocalCommit: commit,
      })
      await waitFor(() => {
        const live = harness.view.container.querySelector(
          'span[aria-live="polite"][aria-atomic="true"]'
        )
        assert.ok(live)
        assert.strictEqual(
          live.textContent,
          `刚刚提交了“${commit.summary}”（SHA ${commit.shortSha}）`
        )
      })
    })

    for (const previous of [
      { kind: 'analyzing', runId: 'run', cancelRequested: false },
      {
        kind: 'error',
        runId: 'run',
        retry: 'recovery',
        settling: false,
        selectionNeedsReview: false,
        error: new ErrorWithMetadata(new Error('Rollback needed'), {}),
      },
      {
        kind: 'error',
        runId: 'run',
        retry: 'refresh',
        settling: false,
        selectionNeedsReview: false,
        error: new ErrorWithMetadata(new Error('Refresh needed'), {}),
      },
      {
        kind: 'error',
        runId: 'run',
        retry: null,
        settling: true,
        selectionNeedsReview: false,
        error: new ErrorWithMetadata(new Error('Still settling'), {}),
      },
    ] as const) {
      it(`does not announce an earlier ${previous.kind}${
        previous.kind === 'error' ? `/${previous.retry}` : ''
      } commit as manual success`, async () => {
        const harness = renderForm({
          assistedCommitState: previous,
        })
        harness.rerender({
          assistedCommitState: { kind: 'idle' },
          mostRecentLocalCommit: createCommit(),
        })
        const live = harness.view.container.querySelector(
          'span[aria-live="polite"][aria-atomic="true"]'
        )
        assert.ok(live)
        assert.ok(!live.textContent?.includes('刚刚提交了'))
      })
    }

    it('never announces transient assisted commits as completed before acceptance', async () => {
      const commit = createCommit()
      const harness = renderForm({
        assistedCommitState: {
          kind: 'finishing',
          runId: 'run',
          cancelRequested: false,
        },
        mostRecentLocalCommit: null,
      })
      harness.rerender({ mostRecentLocalCommit: commit })
      await waitFor(() => {
        const live = harness.view.container.querySelector(
          'span[aria-live="polite"][aria-atomic="true"]'
        )
        assert.ok(live)
        assert.ok(!live.textContent?.includes('刚刚提交了'))
      })
    })

    it('honors both unknown-coauthor and hidden-file confirmations before dispatch', () => {
      let confirmAuthors: (() => void) | null = null
      let confirmFiles: (() => void) | null = null
      const { requests, onCreateCommit } = captureCommits()
      renderForm({
        commitMessage: draft,
        onCreateCommit,
        coAuthors: [{ kind: 'unknown', username: 'missing', state: 'error' }],
        showPromptForCommittingFileHiddenByFilter: true,
        onConfirmCommitWithUnknownCoAuthors: (_authors, proceed) => {
          confirmAuthors = proceed
        },
        onFilesToCommitNotVisible: proceed => {
          confirmFiles = proceed
        },
      })
      fireEvent.click(
        screen.getByRole('button', {
          name: '提交 1 个文件到 main',
        })
      )
      assert.strictEqual(requests.length, 0)
      assert.ok(confirmAuthors)
      const acceptAuthors: () => void = confirmAuthors
      acceptAuthors()
      assert.strictEqual(requests.length, 0)
      assert.ok(confirmFiles)
      const acceptFiles: () => void = confirmFiles
      acceptFiles()
      assert.strictEqual(requests.length, 1)
      assert.deepStrictEqual(requests[0].trailers, [])
    })
  })
})

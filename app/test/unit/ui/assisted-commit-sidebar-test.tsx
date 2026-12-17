import assert from 'node:assert'
import { before, describe, it, TestContext } from 'node:test'
import { ipcRenderer } from 'electron'
import * as React from 'react'
import { writeFile } from 'fs/promises'
import { join } from 'path'
import { ChangesSidebar } from '../../../src/ui/changes/sidebar'
import { ChangesSelectionKind } from '../../../src/lib/app-state'
import { ErrorWithMetadata } from '../../../src/lib/error-with-metadata'
import { TipState } from '../../../src/models/tip'
import { createAssistedCommitRunHarness } from '../../helpers/assisted-commit-run'
import { seed } from '../../helpers/assisted-commit'
import {
  deferred,
  wholeSelectionResponse,
} from '../../helpers/copilot-assisted-commit'
import { fireEvent, render, screen, waitFor } from '../../helpers/ui/render'

before(() => {
  ipcRenderer.send = () => {}
})

class ListResizeObserver implements ResizeObserver {
  public constructor(private readonly callback: ResizeObserverCallback) {}

  public observe(target: Element) {
    Object.defineProperties(target, {
      offsetWidth: { configurable: true, value: 400 },
      offsetHeight: { configurable: true, value: 400 },
    })
    this.callback(
      [
        {
          target,
          contentRect: new DOMRect(0, 0, 400, 400),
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

describe('real assisted Changes sidebar wiring', () => {
  it('uses the ordinary submit action even with a saved assisted preference', async t => {
    const { h, repository, renderSidebar } = await setupSidebar(t, ['file'])
    await h.dispatcher.setCommitMode(repository, 'copilot')
    const submit = t.mock.method(
      h.dispatcher,
      'commitIncludedChanges',
      async (..._args: Parameters<typeof h.dispatcher.commitIncludedChanges>) =>
        false
    )
    const { container } = render(renderSidebar())
    assert.strictEqual(
      screen.queryByRole('button', { name: '选择提交方式' }),
      null
    )
    assert.strictEqual(container.querySelector('.copilot-commit-panel'), null)
    fireEvent.change(screen.getByRole('combobox', { name: '提交摘要' }), {
      target: { value: 'Manual title' },
    })
    const button = container.querySelector('button.commit-button')
    assert.ok(button)
    fireEvent.click(button)
    await waitFor(() => assert.strictEqual(submit.mock.callCount(), 1))
    assert.strictEqual(
      submit.mock.calls[0].arguments[1].summary,
      'Manual title'
    )
    assert.strictEqual(h.propose.mock.callCount(), 0)
  })

  async function setupSidebar(t: TestContext, paths: ReadonlyArray<string>) {
    const originalResizeObserver = window.ResizeObserver
    window.ResizeObserver = ListResizeObserver
    t.after(() => {
      window.ResizeObserver = originalResizeObserver
    })
    const source = await seed(
      t,
      Object.fromEntries(paths.map(path => [path, 'before\n']))
    )
    for (const path of paths) {
      await writeFile(join(source.path, path), 'selected\n')
    }
    const h = await createAssistedCommitRunHarness(t)
    const repository = await h.register(source)

    const renderSidebar = () => {
      const state = h.state(repository)
      return (
        <ChangesSidebar
          repository={repository}
          changes={state.changesState}
          aheadBehind={state.aheadBehind}
          dispatcher={h.dispatcher}
          commitAuthor={state.commitAuthor}
          branch={
            state.branchesState.tip.kind === TipState.Valid
              ? state.branchesState.tip.branch.name
              : null
          }
          emoji={new Map()}
          mostRecentLocalCommit={null}
          issuesStore={h.stores.issuesStore}
          availableWidth={400}
          isCommitting={state.isCommitting}
          hookProgress={state.hookProgress}
          onShowCommitProgress={undefined}
          commitToAmend={null}
          isPushPullFetchInProgress={false}
          gitHubUserStore={h.stores.gitHubUserStore}
          focusCommitMessage={false}
          askForConfirmationOnDiscardChanges={false}
          askForConfirmationOnCommitFilteredChanges={false}
          accounts={h.appStore['accounts']}
          isShowingModal={false}
          isShowingFoldout={false}
          onOpenInExternalEditor={() => {}}
          onChangesListScrolled={() => {}}
          shouldNudgeToCommit={false}
          commitSpellcheckEnabled={false}
          showCommitLengthWarning={false}
          showChangesFilter={true}
          skipCommitHooks={state.skipCommitHooks}
          signOffCommits={state.signOffCommits}
          allowEmptyCommit={state.allowEmptyCommit}
          onUpdateCommitOptions={(repo, options) =>
            h.dispatcher.updateCommitOptions(repo, options)
          }
        />
      )
    }

    return { h, repository, renderSidebar }
  }

  it('keeps the diff and filtered checkbox scope when a directory is collapsed', async t => {
    const paths = ['src/a.ts', 'src/nested/b.ts', 'test.ts']
    const { h, repository, renderSidebar } = await setupSidebar(t, paths)
    const view = render(renderSidebar())
    const rows = () => view.container.querySelectorAll('#changes-list .file')
    await waitFor(() => assert.strictEqual(rows().length, paths.length))
    const included = () => h.request(repository).files.map(file => file.path)
    const selection = () => h.state(repository).changesState.selection
    const selected = selection()
    assert.ok(selected.kind === ChangesSelectionKind.WorkingDirectory)
    assert.ok(selected.diff)
    assert.deepStrictEqual(included(), paths)

    fireEvent.click(screen.getByRole('button', { name: '树形' }))
    fireEvent.change(screen.getByPlaceholderText('筛选文件'), {
      target: { value: 'src' },
    })
    view.rerender(renderSidebar())

    const folder = () => screen.getByRole('button', { name: /src/ })
    const checkAll = () => screen.getByRole('checkbox', { name: /2\s*\/.*3/ })
    assert.deepStrictEqual(
      Array.from(
        rows(),
        row => row.querySelector('.file-tree-label')?.textContent
      ).sort(),
      ['a.ts', 'b.ts']
    )
    fireEvent.click(folder())
    assert.strictEqual(rows().length, 0)
    assert.deepStrictEqual(selection(), selected)
    assert.deepStrictEqual(included(), paths)

    // Collapsing a folder must not remove its children from filter results.
    fireEvent.click(checkAll())
    assert.deepStrictEqual(included(), ['test.ts'])
    view.rerender(renderSidebar())
    fireEvent.click(checkAll())
    assert.deepStrictEqual(included(), paths)
    view.rerender(renderSidebar())
    fireEvent.click(folder())
    assert.strictEqual(rows().length, 2)
    fireEvent.click(screen.getByRole('button', { name: '列表' }))
    assert.strictEqual(
      view.container.querySelector('.file-tree-directory'),
      null
    )
    assert.strictEqual(rows().length, 2)
  })

  it('reveals and selects a filtered match inside a collapsed directory', async t => {
    const { h, repository, renderSidebar } = await setupSidebar(t, [
      'a.ts',
      'src/b.ts',
    ])
    const view = render(renderSidebar())
    fireEvent.click(screen.getByRole('button', { name: '树形' }))
    fireEvent.click(await screen.findByRole('button', { name: /src/ }))
    assert.strictEqual(screen.queryByText('b.ts'), null)

    fireEvent.change(screen.getByPlaceholderText('筛选文件'), {
      target: { value: 'b.ts' },
    })
    view.rerender(renderSidebar())
    assert.strictEqual(
      view.container.querySelector('.file-tree-label')?.textContent,
      'b.ts'
    )
    await waitFor(() => {
      const { workingDirectory, selection } = h.state(repository).changesState
      assert.ok(selection.kind === ChangesSelectionKind.WorkingDirectory)
      assert.ok(selection.diff)
      assert.deepStrictEqual(
        selection.selectedFileIDs.map(
          id => workingDirectory.findFileWithID(id)?.path
        ),
        ['src/b.ts']
      )
    })
  })

  it('ignores file inclusion changes before React rerenders when assisted commit locks the repository and rejects direct AppStore mutation promises asynchronously', async t => {
    const { h, repository, renderSidebar } = await setupSidebar(t, ['file'])
    const analyzing = deferred<void>()
    const finish = deferred<void>()
    h.propose.mock.mockImplementation(async (_account, analysis) => {
      analyzing.resolve()
      await finish.promise
      return wholeSelectionResponse(analysis)
    })

    const view = render(renderSidebar())
    t.after(() => view.unmount())
    const changeFileIncluded = t.mock.method(h.dispatcher, 'changeFileIncluded')
    const file = h.state(repository).changesState.workingDirectory.files[0]
    assert.ok(file)

    const running = h.dispatcher.createCopilotAssistedCommits(
      repository,
      h.request(repository)
    )
    await analyzing.promise

    try {
      // Simulate a checkbox click arriving before React rerenders with
      // isCommitting=true.
      const checkboxes = Array.from(
        view.container.querySelectorAll<HTMLInputElement>(
          'input[type="checkbox"]'
        )
      )
      assert.ok(checkboxes.length >= 2)
      for (const checkbox of checkboxes) {
        fireEvent.click(checkbox)
      }
      assert.strictEqual(changeFileIncluded.mock.callCount(), 0)

      // Direct Promise-returning AppStore/Dispatcher calls should reject
      // asynchronously instead of throwing synchronously on event stacks.
      const promises: Array<Promise<unknown>> = []
      assert.doesNotThrow(() => {
        promises.push(h.dispatcher.changeFileIncluded(repository, file, false))
        promises.push(
          h.dispatcher.changeFileLineSelection(
            repository,
            file,
            file.selection.withSelectNone()
          )
        )
        promises.push(h.dispatcher.changeIncludeAllFiles(repository, false))
        promises.push(h.dispatcher.setCommitMode(repository, 'manual'))
        promises.push(h.dispatcher.setPushAfterCommit(repository, true))
        promises.push(
          h.dispatcher.updateCommitOptions(repository, {
            allowEmptyCommit: true,
          })
        )
      })
      for (const promise of promises) {
        await assert.rejects(
          promise,
          /Finish or cancel the assisted commit run before changing this repository/
        )
      }
    } finally {
      finish.resolve()
      await running
    }
  })

  it('disables file inclusion checkboxes when assisted commit retains a locked recovery-retry error', async t => {
    const originalResizeObserver = window.ResizeObserver
    window.ResizeObserver = ListResizeObserver
    t.after(() => {
      window.ResizeObserver = originalResizeObserver
    })
    const source = await seed(t, { file: 'before\n' })
    await writeFile(join(source.path, 'file'), 'selected\n')
    const h = await createAssistedCommitRunHarness(t)
    const repository = await h.register(source)
    const state = h.state(repository)
    const lockedChangesState = {
      ...state.changesState,
      assistedCommit: {
        kind: 'error' as const,
        runId: 'run-locked',
        error: new ErrorWithMetadata(new Error('Refresh required'), {}),
        retry: 'refresh' as const,
        selectionNeedsReview: false,
        settling: false,
      },
    }

    const view = render(
      <ChangesSidebar
        repository={repository}
        changes={lockedChangesState}
        aheadBehind={state.aheadBehind}
        dispatcher={h.dispatcher}
        commitAuthor={state.commitAuthor}
        branch={
          state.branchesState.tip.kind === TipState.Valid
            ? state.branchesState.tip.branch.name
            : null
        }
        emoji={new Map()}
        mostRecentLocalCommit={null}
        issuesStore={h.stores.issuesStore}
        availableWidth={400}
        isCommitting={false}
        hookProgress={null}
        onShowCommitProgress={undefined}
        commitToAmend={null}
        isPushPullFetchInProgress={false}
        gitHubUserStore={h.stores.gitHubUserStore}
        focusCommitMessage={false}
        askForConfirmationOnDiscardChanges={false}
        askForConfirmationOnCommitFilteredChanges={false}
        accounts={h.appStore['accounts']}
        isShowingModal={false}
        isShowingFoldout={false}
        onOpenInExternalEditor={() => {}}
        onChangesListScrolled={() => {}}
        shouldNudgeToCommit={false}
        commitSpellcheckEnabled={false}
        showCommitLengthWarning={false}
        showChangesFilter={true}
        skipCommitHooks={state.skipCommitHooks}
        signOffCommits={state.signOffCommits}
        allowEmptyCommit={state.allowEmptyCommit}
        onUpdateCommitOptions={(repo, options) =>
          h.dispatcher.updateCommitOptions(repo, options)
        }
      />
    )
    t.after(() => view.unmount())

    await waitFor(() =>
      assert.ok(
        view.container.querySelectorAll('input[type="checkbox"]').length >= 2
      )
    )
    const checkboxes = Array.from(
      view.container.querySelectorAll<HTMLInputElement>(
        'input[type="checkbox"]'
      )
    )
    for (const checkbox of checkboxes) {
      assert.strictEqual(checkbox.disabled, true)
    }
  })
})

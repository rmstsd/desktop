import assert from 'node:assert'
import { describe, it } from 'node:test'
import * as React from 'react'
import { ipcRenderer } from 'electron'
import { RepositorySectionTab } from '../../../src/lib/app-state'
import { ErrorWithMetadata } from '../../../src/lib/error-with-metadata'
import { CopilotAssistedCommitError } from '../../../src/lib/copilot-assisted-commit'
import { AheadBehindStore } from '../../../src/lib/stores/ahead-behind-store'
import { AssistedCommitRunState } from '../../../src/models/assisted-commit-run'
import { ImageDiffType } from '../../../src/models/diff'
import { TutorialStep } from '../../../src/models/tutorial-step'
import { AppError } from '../../../src/ui/app-error'
import { RepositoryView } from '../../../src/ui/repository'
import { createAssistedCommitRunHarness } from '../../helpers/assisted-commit-run'
import { seed } from '../../helpers/assisted-commit'
import { render, screen, within } from '../../helpers/ui/render'

describe('assisted commit error details', () => {
  for (const kind of ['error'] as const) {
    it('keeps the manual form locked without showing an assisted panel and preserves error diagnostics', async t => {
      const source = await seed(t, { file: 'unchanged\n' })
      const h = await createAssistedCommitRunHarness(t)
      const repository = await h.register(source)
      const message =
        'Long native failure\nremote: Full receiver diagnostic\n' +
        'Native detail '.repeat(60)
      const underlying = new Error(message, {
        cause: new AggregateError(
          [
            new Error('Original transport cause'),
            new Error('Owned cleanup diagnostic'),
          ],
          'Additional retained failures'
        ),
      })
      const error = new ErrorWithMetadata(
        new CopilotAssistedCommitError('cleanup-failed', message, {
          cause: underlying,
          cleanupErrors: [new Error('SDK runtime cleanup diagnostic')],
        }),
        { repository }
      )
      const state: AssistedCommitRunState = {
        kind,
        runId: 'run',
        retry: 'recovery',
        settling: false,
        selectionNeedsReview: false,
        error,
      }
      h.stores.repositoryStateCache.update(repository, () => ({
        selectedSection: RepositorySectionTab.Changes,
      }))
      h.stores.repositoryStateCache.updateChangesState(repository, () => ({
        assistedCommit: state,
      }))
      const width = { value: 300, min: 200, max: 600 }
      const view = render(
        <RepositoryView
          repository={repository}
          state={h.state(repository)}
          dispatcher={h.dispatcher}
          emoji={new Map()}
          sidebarWidth={width}
          branchSidebarWidth={{ value: 180, min: 146, max: 480 }}
          commitSummaryWidth={width}
          stashedFilesWidth={width}
          issuesStore={h.stores.issuesStore}
          gitHubUserStore={h.stores.gitHubUserStore}
          onViewCommitOnGitHub={() => {}}
          imageDiffType={ImageDiffType.TwoUp}
          hideWhitespaceInChangesDiff={false}
          hideWhitespaceInHistoryDiff={false}
          showSideBySideDiff={false}
          showDiffCheckMarks={false}
          preferAbsoluteDates={true}
          askForConfirmationOnDiscardChanges={false}
          askForConfirmationOnCommitFilteredChanges={false}
          askForConfirmationOnDiscardStash={false}
          askForConfirmationOnCheckoutCommit={false}
          focusCommitMessage={false}
          commitSpellcheckEnabled={false}
          showCommitLengthWarning={false}
          accounts={h.appStore['accounts']}
          isShowingModal={false}
          isShowingFoldout={false}
          isExternalEditorAvailable={false}
          resolvedExternalEditor={null}
          onOpenInExternalEditor={() => {}}
          appMenu={undefined}
          currentTutorialStep={TutorialStep.NotApplicable}
          onExitTutorial={() => {}}
          aheadBehindStore={new AheadBehindStore()}
          onCherryPick={() => {}}
          showChangesFilter={false}
          skipCommitHooks={false}
          signOffCommits={false}
          allowEmptyCommit={false}
          onUpdateCommitOptions={() => {}}
        />
      )
      assert.strictEqual(view.container.textContent?.includes(message), false)
      assert.strictEqual(
        view.container.querySelector('.copilot-commit-panel'),
        null
      )
      assert.strictEqual(
        screen.queryByRole('button', { name: '选择提交方式' }),
        null
      )
      const submit = view.container.querySelector<HTMLButtonElement>(
        'button.commit-button'
      )
      assert.strictEqual(submit?.getAttribute('aria-disabled'), 'true')
      view.unmount()
      render(
        <AppError
          error={error}
          showCauses={true}
          onDismissed={() => {}}
          onShowPopup={() => {}}
          onRetryAction={() =>
            assert.fail('Details must not retry a generic operation')
          }
        />
      )
      const dialog = screen.getByRole('alertdialog', { hidden: true })
      assert.ok(dialog.textContent?.includes(message))
      assert.ok(within(dialog).getByText('Original transport cause'))
      assert.ok(within(dialog).getByText('Owned cleanup diagnostic'))
      assert.ok(within(dialog).getByText('SDK runtime cleanup diagnostic'))
      assert.strictEqual(screen.queryByRole('button', { name: /Retry/ }), null)
    })
  }

  it('leaves ordinary error dialogs unchanged unless causes are explicitly requested', t => {
    const send = ipcRenderer.send
    ipcRenderer.send = () => {}
    t.after(() => {
      ipcRenderer.send = send
    })
    render(
      <AppError
        error={
          new Error('Ordinary error', {
            cause: new Error('Hidden ordinary cause'),
          })
        }
        onDismissed={() => {}}
        onShowPopup={() => {}}
        onRetryAction={() => {}}
      />
    )
    assert.ok(screen.getByText('Ordinary error'))
    assert.strictEqual(screen.queryByText('Hidden ordinary cause'), null)
  })
})

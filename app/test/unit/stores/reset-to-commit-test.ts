import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, it } from 'node:test'
import { RepositorySectionTab } from '../../../src/lib/app-state'
import { getCommit } from '../../../src/lib/git/log'
import { PopupType } from '../../../src/models/popup'
import { rawGit, tip } from '../../helpers/assisted-commit'
import { addBareRemote } from '../../helpers/assisted-commit-push'
import { createAssistedCommitRunHarness } from '../../helpers/assisted-commit-run'
import { isolateGitConfig } from '../../helpers/git-config'
import { setupEmptyRepository } from '../../helpers/repositories'
import { makeCommit } from '../../helpers/repository-scaffolding'

describe('重置到已推送的提交', () => {
  for (const dirty of [false, true]) {
    const mode = dirty ? '有改动并确认后' : '工作区干净时'
    it(`${mode}只回退本地分支并保留工作区`, async t => {
      await isolateGitConfig(t)
      const source = await setupEmptyRepository(t)
      for (const contents of ['第一版', '第二版']) {
        await makeCommit(source, {
          entries: [{ path: 'file.txt', contents }],
          commitMessage: contents,
        })
      }
      const remote = await addBareRemote(t, source)
      const target = await getCommit(source, 'HEAD^')
      assert.ok(target)
      const file = join(source.path, 'file.txt')
      if (dirty) {
        await writeFile(file, '本地改动')
        await rawGit(source, ['add', '--', 'file.txt'])
      }

      const { dispatcher, register, state, appStore } =
        await createAssistedCommitRunHarness(t)
      const repository = await register(source)
      dispatcher.setPushAfterCommit(repository, true)
      const push = t.mock.method(appStore, '_push')
      await dispatcher.resetToCommit(repository, target)

      if (dirty) {
        assert.equal(await tip(repository), remote.originalTip)
        assert.equal(
          appStore['popupManager'].currentPopup?.type,
          PopupType.WarningBeforeReset
        )
        await dispatcher.resetToCommit(repository, target, false)
      }

      assert.equal(await tip(repository), target.sha)
      assert.equal(await remote.tip(), remote.originalTip)
      assert.equal(push.mock.callCount(), 0)
      assert.equal(await readFile(file, 'utf8'), dirty ? '本地改动' : '第二版')
      const staged = await rawGit(repository, ['diff', '--cached', '--name-only'])
      assert.equal(staged, '')
      const { selectedSection, aheadBehind, changesState } = state(repository)
      assert.equal(selectedSection, RepositorySectionTab.Changes)
      assert.deepEqual(aheadBehind, { ahead: 0, behind: 1 })
      assert.deepEqual(
        changesState.workingDirectory.files.map(f => f.path),
        ['file.txt']
      )
    })
  }
})

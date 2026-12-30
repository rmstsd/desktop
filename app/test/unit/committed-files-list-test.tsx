import assert from 'node:assert/strict'
import * as Path from 'node:path'
import { before, describe, it, type TestContext } from 'node:test'
import '../helpers/ui/setup'
import { fireEvent, render, waitFor } from '@testing-library/react'
import { captureClipboardWrites } from '../helpers/ui/electron'
import { gitHubRepoFixture } from '../helpers/github-repo-builder'
import { createMockDispatcher } from '../helpers/mock-dispatcher'
import { Commit } from '../../src/models/commit'
import { CommitIdentity } from '../../src/models/commit-identity'
import { ImageDiffType } from '../../src/models/diff'
import { Repository } from '../../src/models/repository'
import { AppFileStatusKind, CommittedFileChange } from '../../src/models/status'
import { ContextMenuHost } from '../../src/ui/lib/context-menu-host'
import { getTreeView, setTreeView } from '../../src/ui/lib/file-tree'

let SelectedCommits: typeof import('../../src/ui/history/selected-commits').SelectedCommits

before(async (t: TestContext) => {
  t.mock.module('../../src/ui/diff/seamless-diff-switcher.tsx', {
    namedExports: { SeamlessDiffSwitcher: () => null },
  })
  const history = await import('../../src/ui/history/selected-commits')
  SelectedCommits = history.SelectedCommits
})

const root = Path.resolve('app/src')

function setup(t: TestContext, local = false) {
  t.mock.getter(HTMLElement.prototype, 'offsetWidth', () => 340)
  t.mock.getter(HTMLElement.prototype, 'offsetHeight', () => 280)
  const previous = getTreeView()
  setTreeView(true)
  t.after(() => setTreeView(previous))

  const repo = gitHubRepoFixture({ owner: 'owner', name: 'example' })
  const author = new CommitIdentity('Test', 'test@example.org', new Date())
  const commit = new Commit('abc', 'abc', '提交', '', author, author, [], [], [])
  const files = ['ui/history/file-list.tsx', 'old folder/旧 #1/a.ts'].map(
    path =>
      new CommittedFileChange(
        path,
        { kind: AppFileStatusKind.Modified },
        'abc',
        'def'
      )
  )
  const openInBrowser = t.mock.fn(async () => true)
  const onOpenInExternalEditor = t.mock.fn()
  const onViewCommitOnGitHub = t.mock.fn()
  const changeFileSelection = t.mock.fn()
  const ui = render(
    <>
      <ContextMenuHost />
      <SelectedCommits
        repository={new Repository(root, 1, repo, false)}
        dispatcher={createMockDispatcher({ openInBrowser, changeFileSelection })}
        selectedCommits={[commit]}
        shasInDiff={['abc']}
        localCommitSHAs={local ? ['abc'] : []}
        changesetData={{ files, linesAdded: 1, linesDeleted: 0 }}
        selectedFile={null}
        currentDiff={null}
        commitSummaryWidth={{ value: 340, min: 100, max: 500 }}
        selectedDiffType={ImageDiffType.TwoUp}
        externalEditorLabel="VS Code"
        onOpenInExternalEditor={onOpenInExternalEditor}
        onViewCommitOnGitHub={onViewCommitOnGitHub}
        hideWhitespaceInDiff={false}
        showSideBySideDiff={false}
        onOpenSubmodule={t.mock.fn()}
        onChangeImageDiffType={t.mock.fn()}
        showDragOverlay={false}
        isContiguous={true}
        accounts={[]}
      />
    </>
  )
  const menu = (name: string) => ui.getByRole('menuitem', { name })
  return {
    ui,
    menu,
    openInBrowser,
    onOpenInExternalEditor,
    onViewCommitOnGitHub,
    changeFileSelection,
  }
}

describe('提交历史文件树右键菜单', () => {
  it('右键折叠的目录可以复制路径和打开编辑器，不展开目录或切换文件', async t => {
    const { ui, menu, onOpenInExternalEditor, changeFileSelection } = setup(t)
    const clipboard = captureClipboardWrites()
    t.after(clipboard.restore)
    const folder = ui.getByText('history')
    fireEvent.click(folder)
    assert.equal(ui.queryByText('file-list.tsx'), null)
    fireEvent.contextMenu(folder)
    assert.equal(ui.queryByText('使用默认程序打开'), null)
    fireEvent.click(menu('复制文件夹路径'))
    fireEvent.contextMenu(folder)
    fireEvent.click(menu('复制文件夹相对路径'))
    assert.deepEqual(clipboard.writes, [
      Path.join(root, 'ui', 'history'),
      Path.join('ui', 'history'),
    ])
    fireEvent.contextMenu(folder)
    const editor = menu('在 VS Code 中打开')
    await waitFor(() => assert.ok(!editor.matches(':disabled')))
    fireEvent.click(editor)
    assert.deepEqual(onOpenInExternalEditor.mock.calls[0].arguments, [
      'ui/history',
    ])
    assert.equal(changeFileSelection.mock.callCount(), 0)
    assert.equal(ui.queryByText('file-list.tsx'), null)
  })

  it('本地没有该目录也能查看已推送的目录，文件仍定位到提交差异', async t => {
    const { ui, menu, openInBrowser, onViewCommitOnGitHub } = setup(t)
    fireEvent.contextMenu(ui.getByText('旧 #1'))
    await ui.findByText('磁盘上不存在此文件夹')
    assert.ok(menu('在 VS Code 中打开').matches(':disabled'))
    assert.ok(!menu('复制文件夹路径').matches(':disabled'))
    fireEvent.click(menu('在 GitHub 上查看'))
    assert.deepEqual(openInBrowser.mock.calls[0].arguments, [
      'https://github.com/owner/example/tree/abc/old%20folder/%E6%97%A7%20%231',
    ])
    fireEvent.contextMenu(ui.getByText('file-list.tsx'))
    assert.ok(menu('使用默认程序打开'))
    fireEvent.click(menu('在 GitHub 上查看'))
    assert.deepEqual(onViewCommitOnGitHub.mock.calls[0].arguments, [
      'abc',
      'ui/history/file-list.tsx',
    ])
  })

  it('未推送的提交禁用目录的 GitHub 链接', t => {
    const { ui, menu } = setup(t, true)
    fireEvent.contextMenu(ui.getByText('ui'))
    assert.ok(menu('在 GitHub 上查看').matches(':disabled'))
  })
})

import assert from 'node:assert/strict'
import { EOL } from 'node:os'
import * as Path from 'node:path'
import { before, describe, it, type TestContext } from 'node:test'
import '../helpers/ui/setup'
import { act, fireEvent, render, waitFor } from '@testing-library/react'
import { captureClipboardWrites } from '../helpers/ui/electron'
import { gitHubRepoFixture } from '../helpers/github-repo-builder'
import { createMockDispatcher } from '../helpers/mock-dispatcher'
import { Commit } from '../../src/models/commit'
import { CommitIdentity } from '../../src/models/commit-identity'
import {
  DiffSelection,
  DiffSelectionType,
  ImageDiffType,
} from '../../src/models/diff'
import { Repository } from '../../src/models/repository'
import {
  AppFileStatusKind,
  CommittedFileChange,
  WorkingDirectoryFileChange,
} from '../../src/models/status'
import { ChangedFile } from '../../src/ui/changes/changed-file'
import { DiffHeader } from '../../src/ui/diff/diff-header'
import { ContextMenuHost } from '../../src/ui/lib/context-menu-host'
import { getTreeView, setTreeView } from '../../src/ui/lib/file-tree'
import {
  writeClipboardPaths,
  writeClipboardText,
} from '../../src/ui/main-process-proxy'

let SelectedCommits: typeof import('../../src/ui/history/selected-commits').SelectedCommits

before(async (t: TestContext) => {
  t.mock.module('../../src/ui/diff/seamless-diff-switcher.tsx', {
    namedExports: { SeamlessDiffSwitcher: () => null },
  })
  const history = await import('../../src/ui/history/selected-commits')
  SelectedCommits = history.SelectedCommits
})

const root = Path.resolve('app/src')
const displayRoot = root.replaceAll('\\', '/')

function setup(t: TestContext, local = false) {
  t.mock.getter(HTMLElement.prototype, 'offsetWidth', () => 340)
  t.mock.getter(HTMLElement.prototype, 'offsetHeight', () => 280)
  const previous = getTreeView()
  setTreeView(true)
  t.after(() => setTreeView(previous))

  const repo = gitHubRepoFixture({ owner: 'owner', name: 'example' })
  const author = new CommitIdentity('Test', 'test@example.org', new Date())
  const commit = new Commit(
    'abc',
    'abc',
    '提交',
    '',
    author,
    author,
    [],
    [],
    []
  )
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
        dispatcher={createMockDispatcher({
          openInBrowser,
          changeFileSelection,
        })}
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

it('文件列表和差异标题随可用宽度及文字宽度变化重新截断路径', t => {
  const observers = t.mock.method(globalThis, 'ResizeObserver')
  const observe = t.mock.method(ResizeObserver.prototype, 'observe')
  const unobserve = t.mock.method(ResizeObserver.prototype, 'unobserve')
  let charWidth = 10
  t.mock.method(
    HTMLSpanElement.prototype,
    'getBoundingClientRect',
    function (this: HTMLSpanElement) {
      return new DOMRect(0, 0, this.textContent.length * charWidth + 0.1, 16)
    }
  )
  const { ui } = setup(t)
  fireEvent.click(ui.getByText('列表'))
  const path = ui.container.querySelector<HTMLElement>(
    '.committed-file-entry .path-text-component'
  )
  const fullPath = 'ui/history/file-list.tsx'
  assert.equal(path.textContent, fullPath)

  const working = render(
    <ChangedFile
      file={
        new WorkingDirectoryFileChange(
          'src\\components/changed-file.tsx',
          {
            kind: AppFileStatusKind.Renamed,
            oldPath: 'src\\old-file.tsx',
            renameIncludesModifications: false,
          },
          DiffSelection.fromInitialSelection(DiffSelectionType.All)
        )
      }
      include={true}
      disableSelection={false}
      focused={false}
      onIncludeChanged={t.mock.fn()}
    />
  )
  const [oldPath, newPath] = working.container.querySelectorAll(
    '.working-tree-file-entry .path-text-component'
  )
  const observer = observe.mock.calls.find(c => c.arguments[0] === path)?.this
  const resize = observers.mock.calls.find(c => c.result === observer)
  assert.ok(resize)
  const setWidths = (...sizes: [Element, number][]) => {
    const entries = sizes.map(([target, width]) => ({
      target,
      contentRect: new DOMRect(0, 0, width, 16),
      borderBoxSize: [],
      contentBoxSize: [],
      devicePixelContentBoxSize: [],
    }))
    act(() => resize.arguments[0](entries, resize.result))
  }
  setWidths([path, 150], [oldPath, 180], [newPath, 120])
  assert.match(path.textContent, /…/)
  assert.equal(oldPath.textContent, 'src/old-file.tsx')
  assert.match(newPath.textContent, /…/)
  setWidths([path, 340], [oldPath, 90], [newPath, 360])
  assert.equal(path.textContent, fullPath)
  assert.equal(path.style.maxWidth, `${fullPath.length * 10 + 1}px`)
  assert.match(oldPath.textContent, /…/)
  assert.equal(newPath.textContent, 'src/components/changed-file.tsx')
  setWidths([path, 0])
  assert.equal(path.textContent, fullPath)
  setWidths([path, 100])
  assert.match(path.textContent, /…/)
  working.unmount()
  for (const element of [oldPath, newPath]) {
    assert.ok(unobserve.mock.calls.some(c => c.arguments[0] === element))
  }

  const file = 'app/src/ui/autocompletion/issues-autocompletion-provider.tsx'
  const header = render(
    <DiffHeader
      path={file}
      status={{ kind: AppFileStatusKind.Modified }}
      diff={null}
      isInteractiveDiff={true}
      showSideBySideDiff={false}
      hideWhitespaceInDiff={false}
      onShowSideBySideDiffChanged={t.mock.fn()}
      onHideWhitespaceInDiffChanged={t.mock.fn()}
    />
  )
  const label = header.container.querySelector(
    '.path-label-component .path-text-component'
  )
  const text = label.firstElementChild
  setWidths([label, 441])
  assert.match(label.textContent, /…/)
  // 只有字宽改变，容器宽度没有变化，仍应恢复完整路径。
  charWidth = 6
  setWidths([text, text.getBoundingClientRect().width])
  assert.equal(label.textContent, file)
  assert.ok(observe.mock.calls.some(c => c.arguments[0] === text))
  charWidth = 10
  setWidths([text, text.getBoundingClientRect().width])
  assert.match(label.textContent, /…/)
  setWidths([label, 650])
  assert.equal(label.textContent, file)
  header.unmount()
  assert.ok(unobserve.mock.calls.some(c => c.arguments[0] === text))
})

it('多选复制时逐行格式化路径，普通文本保留原样', async t => {
  const clipboard = captureClipboardWrites()
  t.after(clipboard.restore)
  await writeClipboardPaths(['D:\\项目\\b.ts', 'D:/项目\\a.ts'])
  await writeClipboardPaths(['src\\b.ts', 'src/a.ts'])
  await writeClipboardText('const separator = "\\\\"')
  assert.deepEqual(clipboard.writes, [
    ['D:/项目/b.ts', 'D:/项目/a.ts'].join(EOL),
    ['src/b.ts', 'src/a.ts'].join(EOL),
    'const separator = "\\\\"',
  ])
})

describe('提交历史文件树右键菜单', () => {
  it('复制文件的绝对路径和相对路径时统一使用正斜杠', t => {
    const { ui, menu } = setup(t)
    const clipboard = captureClipboardWrites()
    t.after(clipboard.restore)
    const file = ui.getByText('file-list.tsx')
    fireEvent.contextMenu(file)
    fireEvent.click(menu('复制文件路径'))
    fireEvent.contextMenu(file)
    fireEvent.click(menu('复制文件相对路径'))
    assert.deepEqual(clipboard.writes, [
      displayRoot + '/ui/history/file-list.tsx',
      'ui/history/file-list.tsx',
    ])
  })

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
      displayRoot + '/ui/history',
      'ui/history',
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

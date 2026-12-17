import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it } from 'node:test'
import * as React from 'react'
import { Commit } from '../../../src/models/commit'
import { CommitIdentity } from '../../../src/models/commit-identity'
import { ImageDiffType } from '../../../src/models/diff'
import { Repository } from '../../../src/models/repository'
import {
  AppFileStatusKind,
  CommittedFileChange,
} from '../../../src/models/status'
import { FileList } from '../../../src/ui/history/file-list'
import { SelectedCommits } from '../../../src/ui/history/selected-commits'
import { getTreeView, setTreeView } from '../../../src/ui/lib/file-tree'
import { createMockDispatcher } from '../../helpers/mock-dispatcher'
import { fireEvent, render, screen } from '../../helpers/ui/render'

/** Give the virtualized list a visible viewport in jsdom. */
class ListResizeObserver implements ResizeObserver {
  public constructor(private readonly callback: ResizeObserverCallback) {}

  public observe(target: Element) {
    Object.defineProperties(target, {
      offsetWidth: { configurable: true, value: 300 },
      offsetHeight: { configurable: true, value: 400 },
    })
    this.callback(
      [
        {
          target,
          contentRect: new DOMRect(0, 0, 300, 400),
          borderBoxSize: [],
          contentBoxSize: [],
          devicePixelContentBoxSize: [],
        },
      ],
      this
    )
  }

  public disconnect() {}
  public unobserve() {}
}

const files = ['README.md', 'src/lib/inner.ts', 'src/index.ts'].map(
  path =>
    new CommittedFileChange(
      path,
      { kind: AppFileStatusKind.Modified },
      'HEAD',
      'HEAD^'
    )
)

describe('History file tree', () => {
  let original: typeof ResizeObserver
  beforeEach(() => {
    original = window.ResizeObserver
    window.ResizeObserver = ListResizeObserver
    setTreeView(false)
  })

  afterEach(() => {
    window.ResizeObserver = original
    localStorage.clear()
  })

  it('folds folders without selecting them and routes actions to the original files', async () => {
    const selected = new Array<CommittedFileChange>()
    const opened = new Array<number>()
    const menus = new Array<CommittedFileChange>()
    const view = render(
      <FileList
        files={files}
        treeView={true}
        selectedFile={files[1]}
        onSelectedFileChanged={file => selected.push(file)}
        onRowDoubleClick={row => opened.push(row)}
        onContextMenu={file => menus.push(file)}
        availableWidth={300}
      />
    )

    const folder = await screen.findByText('lib')
    assert.ok(screen.getByText('inner.ts').closest('.selected'))
    fireEvent.mouseDown(folder)
    folder.closest('button')?.focus()
    fireEvent.doubleClick(folder)
    fireEvent.contextMenu(folder)
    fireEvent.click(folder)
    // The list applies its default focus selection on the next frame.
    await new Promise(resolve => window.requestAnimationFrame(resolve))
    assert.equal(screen.queryByText('inner.ts'), null)
    assert.equal(view.container.querySelector('.selected'), null)
    assert.deepEqual([selected, opened, menus], [[], [], []])

    const root = screen.getByText('README.md')
    fireEvent.mouseDown(root)
    fireEvent.doubleClick(root)
    fireEvent.contextMenu(root)
    assert.deepEqual(selected, [files[0]])
    assert.deepEqual(opened, [0])
    assert.deepEqual(menus, [files[0]])

    fireEvent.click(screen.getByText('lib'))
    assert.ok(screen.getByText('inner.ts').closest('.selected'))
    assert.equal(
      view.container.querySelectorAll('.file .status').length,
      files.length
    )
  })

  it('remembers the selected view and expands folders for a different commit', async () => {
    const author = new CommitIdentity('Tester', 'test@example.com', new Date())
    const props = {
      repository: new Repository('/repo', 1, null, false),
      dispatcher: createMockDispatcher({}),
      emoji: new Map(),
      shasInDiff: [],
      localCommitSHAs: [],
      changesetData: { files, linesAdded: 0, linesDeleted: 0 },
      selectedFile: null,
      currentDiff: null,
      commitSummaryWidth: { value: 300, min: 200, max: 600 },
      selectedDiffType: ImageDiffType.TwoUp,
      onOpenInExternalEditor: () => {},
      onViewCommitOnGitHub: () => {},
      hideWhitespaceInDiff: false,
      showSideBySideDiff: false,
      onOpenSubmodule: () => {},
      onChangeImageDiffType: () => {},
      onDiffOptionsOpened: () => {},
      showDragOverlay: false,
      isContiguous: true,
      accounts: [],
    }
    const history = (sha: string) => (
      <SelectedCommits
        {...props}
        selectedCommits={[
          new Commit(sha, sha, sha, '', author, author, [], [], []),
        ]}
      />
    )
    const view = render(history('one'))
    await screen.findByText('README.md')
    assert.equal(view.container.querySelectorAll('.file').length, files.length)
    assert.equal(
      view.container.querySelectorAll('.file-tree-directory').length,
      0
    )
    const list = screen.getByRole('button', { name: '列表' })
    const tree = screen.getByRole('button', { name: '树形' })
    assert.ok(list.classList.contains('selected'))
    assert.ok(!tree.classList.contains('selected'))
    fireEvent.click(tree)
    fireEvent.click(await screen.findByText('src'))
    fireEvent.click(tree)
    assert.ok(tree.classList.contains('selected'))
    assert.ok(!list.classList.contains('selected'))
    assert.ok(getTreeView())
    assert.ok(screen.getByText('共 3 个已更改文件'))
    assert.equal(screen.queryByText('inner.ts'), null)

    view.rerender(history('two'))
    await screen.findByText('inner.ts')
    fireEvent.click(list)
    assert.ok(list.classList.contains('selected'))
    assert.equal(getTreeView(), false)
    await screen.findByText('README.md')
    assert.equal(
      view.container.querySelectorAll('.file-tree-directory').length,
      0
    )
  })
})

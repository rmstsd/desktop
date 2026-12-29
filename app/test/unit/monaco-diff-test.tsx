import assert from 'node:assert/strict'
import { after, before, describe, it, mock } from 'node:test'
import '../helpers/ui/setup'
import { act, fireEvent, render } from '@testing-library/react'
import { DiffParser } from '../../src/lib/diff-parser'
import {
  DiffSelection,
  DiffSelectionType,
  DiffType,
} from '../../src/models/diff'
import {
  AppFileStatusKind,
  WorkingDirectoryFileChange,
} from '../../src/models/status'

function snapshot(path: string) {
  const patch = new DiffParser().parse(
    `--- a/file\n+++ b/file\n@@ -1 +1 @@\n-old\n+${path}\n`
  )
  return {
    file: new WorkingDirectoryFileChange(
      path,
      { kind: AppFileStatusKind.Modified },
      DiffSelection.fromInitialSelection(DiffSelectionType.All)
    ),
    diff: { ...patch, kind: DiffType.Text as const, text: patch.contents },
    fileContents: null,
    isLoadingDiff: false,
    readOnly: false,
    showSideBySideDiff: false,
    showDiffCheckMarks: true,
    hideWhitespaceInDiff: false,
    onIncludeChanged: mock.fn(),
  }
}

function createDocument(_path: string, text: string) {
  const dispose = mock.fn()
  return { text, dispose, isDisposed: () => dispose.mock.callCount() > 0 }
}

type TextModel = ReturnType<typeof createDocument>

function prepare(model: { original: TextModel; modified: TextModel }) {
  let finish: () => void
  const pending = new Promise<void>(resolve => {
    finish = resolve
  })
  const dispose = mock.fn()
  return {
    model,
    dispose,
    waitForDiff: () => pending,
    ready: () => act(async () => finish()),
    assertDisposed(times: number) {
      for (const fn of [
        dispose,
        model.original.dispose,
        model.modified.dispose,
      ]) {
        assert.equal(fn.mock.callCount(), times)
      }
    },
  }
}

function editor() {
  const side = { render: mock.fn() }
  const disconnect = mock.fn()
  return {
    getOriginalEditor: () => side,
    getModifiedEditor: () => side,
    updateOptions() {},
    createViewModel: mock.fn(prepare),
    setModel: mock.fn(),
    getLineChanges: () => [1, 8, 15],
    dispose: mock.fn(),
    reveal: mock.fn(),
    gutter: mock.fn(() => disconnect),
    disconnect,
  }
}

describe('MonacoDiff', () => {
  let MonacoDiff: typeof import('../../src/ui/diff/monaco-diff').MonacoDiff
  let widget: ReturnType<typeof editor>

  before(async () => {
    mock.module('../../src/ui/diff/monaco-editor.ts', {
      namedExports: {
        createDocument,
        createDiffEditor: () => widget,
        revealChange: (_view: unknown, line: number) => widget.reveal(line),
      },
    })
    mock.module('../../src/ui/diff/monaco-diff-gutter.ts', {
      namedExports: { bindDiffGutter: () => widget.gutter() },
    })
    MonacoDiff = (await import('../../src/ui/diff/monaco-diff')).MonacoDiff
  })
  after(() => mock.restoreAll())

  function setup() {
    widget = editor()
    const first = snapshot('first')
    const ui = render(<MonacoDiff {...first} />)
    const initial = widget.createViewModel.mock.calls[0].result
    const show = (name: string) => {
      ui.rerender(<MonacoDiff {...snapshot(name)} />)
      return widget.createViewModel.mock.calls.at(-1).result
    }
    return { ui, show, first, initial }
  }

  it('切换时保留旧内容，立即解绑行操作，在新模型就绪后替换并释放', async () => {
    const { ui, first, initial, show } = setup()
    await initial.ready()
    ui.rerender(<MonacoDiff {...first} isLoadingDiff={true} />)
    assert.equal(widget.disconnect.mock.callCount(), 1)
    assert.equal(widget.createViewModel.mock.callCount(), 1)
    const next = show('second')
    assert.equal(widget.gutter.mock.callCount(), 1)
    assert.equal(widget.setModel.mock.callCount(), 1)
    assert.equal(widget.setModel.mock.calls[0].arguments[0], initial)
    initial.assertDisposed(0)
    await next.ready()
    assert.equal(widget.setModel.mock.calls[1].arguments[0], next)
    assert.equal(widget.gutter.mock.callCount(), 2)
    initial.assertDisposed(1)
    next.assertDisposed(0)
    ui.unmount()
    next.assertDisposed(1)
    assert.equal(widget.dispose.mock.callCount(), 1)
  })

  it('迟到的计算结果不会覆盖当前模型，卸载后不会重新挂载', async () => {
    const { ui, initial, show } = setup()
    const latest = show('latest')
    initial.assertDisposed(1)
    await latest.ready()
    await initial.ready()
    assert.equal(widget.setModel.mock.callCount(), 1)
    assert.equal(widget.setModel.mock.calls[0].arguments[0], latest)
    const pending = show('pending')
    ui.unmount()
    await pending.ready()
    assert.equal(widget.setModel.mock.callCount(), 1)
    for (const model of [initial, latest, pending]) {
      model.assertDisposed(1)
    }
  })

  it('导航不跨越首尾，更换文件后回到首处，单处更改禁用双向导航', async () => {
    const { ui, initial, show } = setup()
    const previous = ui.getByTitle('上一处更改')
    const next = ui.getByTitle('下一处更改')
    const check = (line: number, first: boolean, last: boolean) => {
      assert.equal(widget.reveal.mock.calls.at(-1).arguments[0], line)
      assert.equal(previous.hasAttribute('disabled'), first)
      assert.equal(next.hasAttribute('disabled'), last)
    }
    await initial.ready()
    check(1, true, false)
    fireEvent.click(next)
    check(8, false, false)
    fireEvent.click(next)
    check(15, false, true)
    fireEvent.click(previous)
    check(8, false, false)
    await show('other').ready()
    check(1, true, false)
    widget.getLineChanges = () => [7]
    await show('single').ready()
    check(7, true, true)
  })
})

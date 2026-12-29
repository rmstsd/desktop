import assert from 'node:assert/strict'
import { after, afterEach, before, describe, it, mock } from 'node:test'
import * as React from 'react'
import { act, cleanup, render } from '@testing-library/react'
import { DiffParser } from '../../src/lib/diff-parser'
import { Repository } from '../../src/models/repository'
import { AppFileStatusKind, CommittedFileChange } from '../../src/models/status'
import {
  DiffSelection,
  DiffSelectionType,
  DiffType,
  ImageDiffType,
  ITextDiff,
} from '../../src/models/diff'
import type { IFileContents } from '../../src/ui/diff/syntax-highlighting'
import type { Diff } from '../../src/ui/diff'

const repo = new Repository('/repo', 1, null, false)
function file(path: string, revision = 'HEAD') {
  return new CommittedFileChange(
    path,
    { kind: AppFileStatusKind.Modified },
    revision,
    revision + '^'
  )
}

function patch(text: string): ITextDiff {
  const diff = new DiffParser().parse(
    ['--- a/file', '+++ b/file', '@@ -1 +1 @@', '-old', '+' + text, ''].join(
      '\n'
    )
  )
  return { ...diff, kind: DiffType.Text, text: diff.contents }
}

function contents(file: CommittedFileChange, text: string): IFileContents {
  return {
    file,
    oldContents: ['old', 'context', ''],
    newContents: [text, 'context', ''],
    canBeExpanded: true,
  }
}

const defaults = {
  repository: repo,
  file: file('a'),
  diff: patch('first'),
  readOnly: true,
  imageDiffType: ImageDiffType.TwoUp,
  hideWhitespaceInDiff: false,
  showSideBySideDiff: false,
  showDiffCheckMarks: false,
  onChangeImageDiffType: () => {},
}

describe('SeamlessDiffSwitcher', () => {
  let Switcher: typeof import('../../src/ui/diff/seamless-diff-switcher').SeamlessDiffSwitcher
  const renders: React.ComponentProps<typeof Diff>[] = []
  const reads: ((text: string) => void)[] = []

  before(async () => {
    mock.module('../../src/ui/diff/index.tsx', {
      namedExports: {
        Diff: (props: React.ComponentProps<typeof Diff>) => {
          renders.push(props)
          return <span>{props.file.path}</span>
        },
      },
    })
    mock.module('../../src/ui/diff/syntax-highlighting/index.ts', {
      namedExports: {
        getFileContents: (_repo: Repository, file: CommittedFileChange) =>
          new Promise<IFileContents>(resolve => {
            reads.push(text => resolve(contents(file, text)))
          }),
      },
    })
    Switcher = (await import('../../src/ui/diff/seamless-diff-switcher'))
      .SeamlessDiffSwitcher
  })

  afterEach(() => {
    cleanup()
    renders.length = 0
    reads.length = 0
  })
  after(() => mock.restoreAll())

  it('keeps a complete snapshot until the next text file is ready', async () => {
    const view = render(<Switcher {...defaults} />)
    assert.equal(renders.length, 0)
    assert.ok(view.container.querySelector('.loading-indicator'))
    await act(async () => reads[0]('one'))
    const previous = renders.at(-1)
    assert.equal(previous.diff, defaults.diff)

    const next = file('b')
    view.rerender(<Switcher {...defaults} file={next} diff={null} />)
    view.rerender(<Switcher {...defaults} file={next} diff={patch('next')} />)
    for (const pending of renders.slice(1)) {
      assert.equal(pending.isLoadingDiff, true)
      assert.equal(pending.file, defaults.file)
      assert.equal(pending.diff, defaults.diff)
      assert.equal(pending.fileContents, previous.fileContents)
    }
    assert.equal(view.container.querySelector('.loading-indicator'), null)
    await act(async () => reads[1]('two'))
    const ready = renders.at(-1)
    assert.equal(ready.file, next)
    assert.equal(ready.fileContents.file, next)
    assert.equal(ready.isLoadingDiff, false)
  })

  it('blocks stale callbacks immediately and delays the spinner over a previous diff', async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] })
    const onDiscardChanges = t.mock.fn()
    const view = render(
      <Switcher
        {...defaults}
        readOnly={false}
        onDiscardChanges={onDiscardChanges}
      />
    )
    await act(async () => reads[0]('first'))
    assert.equal(renders.at(-1).onDiscardChanges, onDiscardChanges)
    view.rerender(<Switcher {...defaults} file={file('pending')} />)
    renders
      .at(-1)
      .onDiscardChanges(
        defaults.diff,
        DiffSelection.fromInitialSelection(DiffSelectionType.All)
      )
    assert.equal(onDiscardChanges.mock.callCount(), 0)
    act(() => t.mock.timers.tick(149))
    assert.equal(view.container.querySelector('.loading-indicator'), null)
    act(() => t.mock.timers.tick(1))
    assert.ok(view.container.querySelector('.loading-indicator'))
    await act(async () => reads[1]('second'))
    assert.equal(view.container.querySelector('.loading-indicator'), null)
    assert.equal(renders.at(-1).onDiscardChanges, undefined)
  })

  it('discards superseded reads for the same path, including A → B → A', async () => {
    const view = render(<Switcher {...defaults} />)
    view.rerender(<Switcher {...defaults} diff={patch('second')} />)
    view.rerender(<Switcher {...defaults} />)
    await act(async () => reads[0]('stale'))
    assert.equal(renders.length, 0)
    view.rerender(<Switcher {...defaults} showSideBySideDiff={true} />)
    assert.equal(reads.length, 3)
    await act(async () => reads[2]('current'))
    await act(async () => reads[1]('other'))
    assert.equal(renders.at(-1).fileContents.newContents[0], 'current')
    assert.equal(renders.at(-1).showSideBySideDiff, true)
  })

  it('reuses equivalent models only within the same revision and worktree', async () => {
    const view = render(<Switcher {...defaults} />)
    await act(async () => reads[0]('one'))
    view.rerender(
      <Switcher {...defaults} file={file('a')} diff={patch('first')} />
    )
    assert.equal(renders.at(-1).diff, defaults.diff)
    assert.equal(reads.length, 1)
    const revision = file('a', 'HEAD~2')
    view.rerender(<Switcher {...defaults} file={revision} />)
    assert.equal(renders.at(-1).isLoadingDiff, true)
    const other = new Repository('/other-worktree', repo.id, null, false)
    view.rerender(<Switcher {...defaults} file={revision} repository={other} />)
    await act(async () => reads[2]('other worktree'))
    await act(async () => reads[1]('wrong worktree'))
    assert.equal(renders.at(-1).repository, other)
    assert.equal(renders.at(-1).fileContents.newContents[0], 'other worktree')
  })

  it('uses external contents immediately and never overwrites them with Git', async () => {
    const view = render(<Switcher {...defaults} />)
    view.rerender(<Switcher {...defaults} externalFileContents={null} />)
    view.rerender(
      <Switcher
        {...defaults}
        externalFileContents={contents(file('b'), 'wrong')}
      />
    )
    assert.equal(renders.length, 0)
    const first = contents(defaults.file, 'external')
    view.rerender(<Switcher {...defaults} externalFileContents={first} />)
    await act(async () => reads[0]('stale'))
    assert.equal(renders.at(-1).fileContents, first)
    view.rerender(<Switcher {...defaults} externalFileContents={null} />)
    assert.equal(renders.at(-1).isLoadingDiff, true)
    const second = contents(defaults.file, 'new resolution')
    view.rerender(<Switcher {...defaults} externalFileContents={second} />)
    assert.equal(renders.at(-1).fileContents, second)
    assert.equal(reads.length, 1)
  })

  it('cancels text reads on non-text transitions and unmount', async () => {
    const view = render(<Switcher {...defaults} />)
    view.rerender(<Switcher {...defaults} diff={{ kind: DiffType.Binary }} />)
    await act(async () => reads[0]('obsolete text'))
    assert.equal(renders.at(-1).diff.kind, DiffType.Binary)
    assert.equal(renders.at(-1).fileContents, null)
    view.rerender(<Switcher {...defaults} />)
    view.unmount()
    const count = renders.length
    await act(async () => reads[1]('cancelled'))
    assert.equal(renders.length, count)
  })
})

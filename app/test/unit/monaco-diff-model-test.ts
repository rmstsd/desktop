import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { DiffParser } from '../../src/lib/diff-parser'
import { DiffType, ITextDiff } from '../../src/models/diff'
import { AppFileStatusKind, CommittedFileChange } from '../../src/models/status'
import { createMonacoDiffModel } from '../../src/ui/diff/monaco-diff-model'
import type { IFileContents } from '../../src/ui/diff/syntax-highlighting'
import {
  expandTextDiffHunk,
  getTextDiffWithBottomDummyHunk,
} from '../../src/ui/diff/text-diff-expansion'

function parse(...lines: ReadonlyArray<string>): ITextDiff {
  const patch = ['--- a/file', '+++ b/file', ...lines, ''].join('\n')
  const diff = new DiffParser().parse(patch)
  return { ...diff, kind: DiffType.Text, text: diff.contents }
}

function files(original: string, modified: string): IFileContents {
  return {
    file: new CommittedFileChange(
      'file',
      { kind: AppFileStatusKind.Modified },
      'HEAD',
      'HEAD^'
    ),
    oldContents: original.split(/\r?\n/),
    newContents: modified.split(/\r?\n/),
    canBeExpanded: true,
  }
}

describe('createMonacoDiffModel', () => {
  const diff = parse(
    '@@ -2,2 +2,3 @@',
    ' context',
    '-old',
    '+new',
    '+added',
    '@@ -7,2 +8,1 @@',
    '-removed',
    ' more'
  )
  const oldText = 'top\ncontext\nold\n4\n5\n6\nremoved\nmore\n9\n10'
  const newText = 'top\ncontext\nnew\nadded\n4\n5\n6\nmore\n9\n10'
  const contents = files(oldText, newText)

  it('uses the full files and maps changes to their original patch indices', () => {
    const model = createMonacoDiffModel(diff, contents, false)
    assert.equal(model.original, oldText)
    assert.equal(model.modified, newText)
    assert.equal(model.hasAdditionalContext, true)
    assert.deepEqual(model.originalLines.get(3), {
      lineNumber: 3,
      patchIndex: 2,
      hunkIndex: 0,
    })
    assert.deepEqual(model.modifiedLines.get(3), {
      lineNumber: 3,
      patchIndex: 3,
      hunkIndex: 0,
    })
    assert.equal(model.modifiedLines.get(4)?.patchIndex, 4)
    assert.deepEqual(model.originalLines.get(7), {
      lineNumber: 7,
      patchIndex: 6,
      hunkIndex: 1,
    })
    assert.deepEqual(model.modifiedLines.get(2), {
      lineNumber: 2,
      hunkIndex: 0,
    })
    assert.deepEqual(model.originalLines.get(6), { lineNumber: 6 })
    assert.deepEqual(model.modifiedLines.get(10), { lineNumber: 10 })
  })

  it('keeps true file numbers when showing just the separated Git hunks', () => {
    const model = createMonacoDiffModel(diff, null, false)
    assert.equal(model.hasAdditionalContext, false)
    assert.equal(model.original, 'context\nold\n\nremoved\nmore\n')
    assert.equal(model.modified, 'context\nnew\nadded\n\nmore\n')
    assert.equal(model.originalLines.has(3), false)
    assert.equal(model.modifiedLines.has(4), false)
    assert.deepEqual(model.originalLines.get(4), {
      lineNumber: 7,
      patchIndex: 6,
      hunkIndex: 1,
    })
    assert.deepEqual(model.modifiedLines.get(5), {
      lineNumber: 8,
      hunkIndex: 1,
    })
    assert.equal(model.modifiedLines.has(6), false)
  })

  it('does not expose unselectable changes from stale or partial contents', () => {
    const fallback = createMonacoDiffModel(diff, null, false)
    for (const unavailable of [
      { ...contents, canBeExpanded: false },
      { ...contents, oldContents: [] },
      { ...contents, newContents: [] },
      files(oldText.slice(0, -1), newText),
      files(oldText, newText.replace('new', 'stale')),
      files(oldText, newText.replace('5', 'edited')),
    ]) {
      assert.deepEqual(
        createMonacoDiffModel(diff, unavailable, false),
        fallback
      )
    }
  })

  it('uses Git’s filtered context when hiding whitespace', () => {
    const patch = parse('@@ -2,2 +2,2 @@', ' a b', '-old', '+new')
    const raw = files('top\na b\nold\n', 'top\nab\nnew\n')
    const model = createMonacoDiffModel(patch, raw, true)
    assert.equal(model.original, 'a b\nold\n')
    assert.equal(model.modified, 'a b\nnew\n')
    assert.equal(model.modifiedLines.get(2)?.lineNumber, 3)
    assert.deepEqual(
      createMonacoDiffModel(diff, contents, true),
      createMonacoDiffModel(diff, null, false)
    )
  })

  it('ignores the expansion placeholder and preserves indices after expansion', () => {
    const padded = getTextDiffWithBottomDummyHunk(diff, diff.hunks, 10, 10)
    assert.ok(padded)
    for (const source of [contents, null]) {
      assert.deepEqual(
        createMonacoDiffModel(padded, source, false),
        createMonacoDiffModel(diff, source, false)
      )
    }

    const expanded = expandTextDiffHunk(
      padded,
      padded.hunks[0],
      'up',
      contents.newContents
    )
    assert.ok(expanded)
    const model = createMonacoDiffModel(expanded, null, false)
    assert.equal(model.originalLines.get(1)?.patchIndex, undefined)
    assert.equal(model.originalLines.get(3)?.patchIndex, 2)
    assert.equal(model.originalLines.get(5)?.patchIndex, 6)
    assert.equal(model.modifiedLines.get(3)?.patchIndex, 3)
  })

  it('handles zero-context insertions and deletions at exact file offsets', () => {
    const patch = parse('@@ -1,0 +2 @@', '+x', '@@ -3 +3,0 @@', '-c')
    const raw = files('a\nb\nc\nd\n', 'a\nx\nb\nd\n')
    const model = createMonacoDiffModel(patch, raw, false)
    assert.equal(model.original, 'a\nb\nc\nd\n')
    assert.equal(model.modified, 'a\nx\nb\nd\n')
    assert.equal(model.originalLines.get(3)?.patchIndex, 3)
    assert.equal(model.modifiedLines.get(2)?.patchIndex, 1)
    assert.equal(model.modifiedLines.size, 4)
  })

  it('keeps terminal newlines and empty lines distinct for new and deleted files', () => {
    const add = parse('@@ -0,0 +1,2 @@', '+first\r', '+\r')
    assert.equal(
      createMonacoDiffModel(add, files('', 'first\n\n'), false)
        .hasAdditionalContext,
      false
    )
    const del = parse('@@ -1,2 +0,0 @@', '-first', '-')
    const added = createMonacoDiffModel(add, null, false)
    const deleted = createMonacoDiffModel(del, null, false)
    assert.equal(added.original, '')
    assert.equal(added.originalLines.size, 0)
    assert.equal(added.modified, 'first\n\n')
    assert.equal(added.modifiedLines.size, 2)
    assert.equal(deleted.original, added.modified)
    assert.equal(deleted.originalLines.size, 2)
    assert.equal(deleted.modified, '')
    assert.equal(deleted.modifiedLines.size, 0)
  })

  it('preserves a newline-only change on either side and skips Git markers', () => {
    const marker = '\\ No newline at end of file'
    const remove = parse('@@ -1 +1 @@', '-x', '+x', marker)
    const add = parse('@@ -1 +1 @@', '-x', marker, '+x')
    const before = createMonacoDiffModel(remove, null, false)
    const after = createMonacoDiffModel(add, null, false)
    assert.equal(before.original, 'x\n')
    assert.equal(before.modified, 'x')
    assert.equal(after.original, 'x')
    assert.equal(after.modified, 'x\n')
    assert.equal(after.modifiedLines.get(1)?.patchIndex, 2)
    assert.equal(after.modifiedLines.has(2), false)
  })
})

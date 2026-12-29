import { DiffLineType, ITextDiff } from '../../models/diff'
import type { IFileContents } from './syntax-highlighting'

export interface IMonacoDiffLine {
  /** One-based line number in this version of the file. */
  readonly lineNumber: number
  /** Original patch index used by DiffSelection. Only changes are selectable. */
  readonly patchIndex?: number
  /** Zero-based index into the current diff's hunks, including after expansion. */
  readonly hunkIndex?: number
}

export interface IMonacoDiffModel {
  readonly original: string
  readonly modified: string
  /** The complete files contain unchanged lines outside Git's patch. */
  readonly hasAdditionalContext: boolean
  /** Keys are one-based Monaco line numbers, including in a patch-only view. */
  readonly originalLines: ReadonlyMap<number, IMonacoDiffLine>
  readonly modifiedLines: ReadonlyMap<number, IMonacoDiffLine>
}

function createDocumentSide() {
  const contents = new Array<string>()
  const lines = new Map<number, IMonacoDiffLine>()
  let trailingNewline = false

  return {
    lines,
    append(text: string, line: IMonacoDiffLine, hasNewline: boolean) {
      contents.push(text)
      lines.set(contents.length, line)
      trailingNewline = hasNewline
    },
    separateHunks() {
      // A blank spacer between unrelated hunks has no corresponding file line.
      contents.push('')
    },
    get text() {
      return contents.join('\n') + (trailingNewline ? '\n' : '')
    },
  }
}

/** Number of real file lines, excluding the empty element after a final LF. */
function lineCount(contents: ReadonlyArray<string>) {
  return contents.length - (contents.at(-1) === '' ? 1 : 0)
}

function buildModel(
  diff: ITextDiff,
  contents: IFileContents | null
): IMonacoDiffModel | null {
  const original = createDocumentSide()
  const modified = createDocumentSide()
  let hasAdditionalContext = false

  // Only fill the gaps if the files agree outside Git's patch. For example,
  // the working tree may have changed between reading the diff and the file.
  function appendContext(
    { oldContents, newContents }: IFileContents,
    oldEnd = lineCount(oldContents),
    newEnd = lineCount(newContents)
  ) {
    const count = oldEnd - original.lines.size
    if (
      count < 0 ||
      count !== newEnd - modified.lines.size ||
      oldEnd > lineCount(oldContents) ||
      newEnd > lineCount(newContents)
    ) {
      return false
    }

    if (count > 0) {
      hasAdditionalContext = true
    }
    for (let i = 0; i < count; i++) {
      const oldIndex = original.lines.size
      const newIndex = modified.lines.size
      const text = oldContents[oldIndex]
      if (text !== newContents[newIndex]) {
        return false
      }
      const hasNewline = oldIndex + 1 < oldContents.length
      original.append(text, { lineNumber: oldIndex + 1 }, hasNewline)
      modified.append(text, { lineNumber: newIndex + 1 }, hasNewline)
    }
    return true
  }

  for (const [hunkIndex, hunk] of diff.hunks.entries()) {
    // The bottom expansion placeholder has just a header, no patch lines.
    if (hunk.lines.length <= 1) {
      continue
    }

    if (contents !== null) {
      const { oldStartLine, oldLineCount, newStartLine, newLineCount } =
        hunk.header
      // For a zero-length range Git reports the line preceding the insertion.
      const oldEnd = oldLineCount === 0 ? oldStartLine : oldStartLine - 1
      const newEnd = newLineCount === 0 ? newStartLine : newStartLine - 1
      if (!appendContext(contents, oldEnd, newEnd)) {
        return null
      }
    } else if (original.lines.size > 0 || modified.lines.size > 0) {
      original.separateHunks()
      modified.separateHunks()
    }

    for (const line of hunk.lines) {
      if (line.type === DiffLineType.Hunk) {
        continue
      }
      const text = line.content.replace(/\r$/, '')
      const change =
        line.isIncludeableLine() && line.originalLineNumber !== null
          ? { patchIndex: line.originalLineNumber }
          : {}
      if (line.oldLineNumber !== null) {
        original.append(
          text,
          { lineNumber: line.oldLineNumber, hunkIndex, ...change },
          !line.noTrailingNewLine
        )
      }
      if (line.newLineNumber !== null) {
        modified.append(
          text,
          { lineNumber: line.newLineNumber, hunkIndex, ...change },
          !line.noTrailingNewLine
        )
      }
    }
  }

  if (contents !== null && !appendContext(contents)) {
    return null
  }

  const model = {
    original: original.text,
    modified: modified.text,
    hasAdditionalContext,
    originalLines: original.lines,
    modifiedLines: modified.lines,
  }
  // A truncated blob or stale hunk must not introduce changes without a
  // matching Git patch index.
  if (
    contents !== null &&
    (model.original !== contents.oldContents.join('\n') ||
      model.modified !== contents.newContents.join('\n'))
  ) {
    return null
  }
  return model
}

/** Build editor text and selection metadata using Git's patch as the source of truth. */
export function createMonacoDiffModel(
  diff: ITextDiff,
  fileContents: IFileContents | null,
  hideWhitespaceInDiff: boolean
): IMonacoDiffModel {
  // Git's -w also ignores whitespace inside a line, which Monaco's
  // ignoreTrimWhitespace cannot reproduce from the complete files.
  if (!hideWhitespaceInDiff && fileContents?.canBeExpanded) {
    const fullModel = buildModel(diff, fileContents)
    if (fullModel !== null) {
      return fullModel
    }
  }
  return buildModel(diff, null)
}

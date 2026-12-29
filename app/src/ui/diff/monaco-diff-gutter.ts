import { editor } from 'monaco-editor/esm/vs/editor/editor.api.js'
import { showContextualMenu, type IMenuItem } from '../../lib/menu-item'
import {
  DiffSelectionType,
  type DiffSelection,
  type ITextDiff,
} from '../../models/diff'
import { findInteractiveOriginalDiffRange } from './diff-explorer'
import type { IMonacoDiffLine, IMonacoDiffModel } from './monaco-diff-model'

interface IGutterOptions {
  readonly diff: ITextDiff
  readonly model: IMonacoDiffModel
  readonly selection?: DiffSelection
  readonly showDiffCheckMarks: boolean
  readonly showSideBySideDiff: boolean
  readonly onIncludeChanged?: (selection: DiffSelection) => void
  readonly onDiscardChanges?: (
    diff: ITextDiff,
    selection: DiffSelection
  ) => void
}

/** Only a Git patch index can identify a line to include or discard. */
export function bindDiffGutter(
  view: editor.IStandaloneDiffEditor,
  options: IGutterOptions
) {
  const {
    diff,
    model,
    selection,
    showDiffCheckMarks,
    onIncludeChanged,
    onDiscardChanges,
  } = options
  const original = view.getOriginalEditor()
  const modified = view.getModifiedEditor()
  const host = view.getContainerDomNode()
  const interactive = selection !== undefined && onIncludeChanged !== undefined
  const digits = Math.max(
    3,
    String(
      Math.max(
        diff.maxLineNumber,
        model.originalLines.size,
        model.modifiedLines.size
      )
    ).length
  )
  const width = digits + (interactive && showDiffCheckMarks ? 3 : 0)

  function numberFor(line?: IMonacoDiffLine) {
    if (!line) {
      return ''
    }
    const label = String(line.lineNumber)
    if (!interactive || line.patchIndex === undefined) {
      return label
    }
    const included = selection.isSelected(line.patchIndex)
    if (!showDiffCheckMarks) {
      return included ? label : '·' + label
    }
    return (included ? '✓ ' : '○ ') + label.padStart(digits, '\u00a0')
  }

  // Unified mode renders deletions as view zones on the modified side.
  // They have no modified line number and must never toggle the adjacent line.
  function deletedLine(target: editor.IMouseTargetViewZone, y: number) {
    const zone = target.element?.closest(
      '.inline-deleted-margin-view-zone, .line-delete-selectable'
    )
    if (!zone || options.showSideBySideDiff) {
      return undefined
    }
    const offset = Math.floor(
      (y - zone.getBoundingClientRect().top) /
        modified.getOption(editor.EditorOption.lineHeight)
    )
    const change = view.getLineChanges()?.find(item => {
      const before =
        item.modifiedStartLineNumber - (item.modifiedEndLineNumber ? 1 : 0)
      return (
        before === target.detail.afterLineNumber &&
        item.originalEndLineNumber > 0
      )
    })
    if (
      !change ||
      offset < 0 ||
      change.originalStartLineNumber + offset > change.originalEndLineNumber
    ) {
      return undefined
    }
    return model.originalLines.get(change.originalStartLineNumber + offset)
  }

  function showMenu(
    code: editor.ICodeEditor,
    event: MouseEvent,
    index?: number
  ) {
    const items: IMenuItem[] = []
    if (interactive && index !== undefined) {
      const range = findInteractiveOriginalDiffRange(diff.hunks, index)
      if (range?.type != null) {
        const { from, to } = range
        const count = to - from + 1
        const all =
          selection.isRangeSelected(from, count) === DiffSelectionType.All
        items.push({
          label: all ? '排除此代码块' : '包含此代码块',
          action: () =>
            onIncludeChanged(selection.withRangeSelection(from, count, !all)),
        })
        if (onDiscardChanges) {
          items.push({
            label: '丢弃此行更改',
            action: () =>
              onDiscardChanges(
                diff,
                selection.withSelectNone().withLineSelection(index, true)
              ),
          })
          if (count > 1) {
            items.push({
              label: `丢弃此代码块的 ${count} 行更改`,
              action: () =>
                onDiscardChanges(
                  diff,
                  selection
                    .withSelectNone()
                    .withRangeSelection(from, count, true)
                ),
            })
          }
        }
        items.push({ type: 'separator' })
      }
    }
    const text = code.getModel()
    const selected = code.getSelection()
    // Inline deletions can be selected as ordinary DOM text.
    const domSelection = window.getSelection()
    const copied =
      (host.contains(domSelection?.anchorNode) && domSelection.toString()) ||
      (selected && text?.getValueInRange(selected))
    items.push(
      {
        label: '复制',
        enabled: !!copied,
        action: () => navigator.clipboard.writeText(copied),
      },
      {
        label: '全选',
        action: () => {
          code.focus()
          code.setSelection(text.getFullModelRange())
        },
      }
    )
    showContextualMenu(items, event)
  }

  function patchIndex(
    code: editor.ICodeEditor,
    target: editor.IMouseTarget,
    clientY: number
  ) {
    if (
      target.type === editor.MouseTargetType.GUTTER_VIEW_ZONE ||
      target.type === editor.MouseTargetType.CONTENT_VIEW_ZONE
    ) {
      return deletedLine(target, clientY)?.patchIndex
    }
    const lines = code === original ? model.originalLines : model.modifiedLines
    return target.position
      ? lines.get(target.position.lineNumber)?.patchIndex
      : undefined
  }

  let start: number | undefined
  let end: number | undefined
  function cancel() {
    start = end = undefined
  }
  // Monaco captures the pointer during line selection and can suppress
  // onMouseMove. Resolve the actual end row even if the last move was skipped.
  function updateEnd({ clientX, clientY }: MouseEvent) {
    if (start === undefined) {
      return
    }
    for (const code of [original, modified]) {
      const target = code.getTargetAtClientPoint(clientX, clientY)
      if (target) {
        end = patchIndex(code, target, clientY) ?? end
        break
      }
    }
  }
  function finish(event: MouseEvent) {
    updateEnd(event)
    if (start !== undefined && end !== undefined) {
      onIncludeChanged(
        selection.withRangeSelection(
          Math.min(start, end),
          Math.abs(end - start) + 1,
          !selection.isSelected(start)
        )
      )
      cancel()
    }
  }

  function connect(
    code: editor.ICodeEditor,
    lines: ReadonlyMap<number, IMonacoDiffLine>
  ) {
    code.updateOptions({
      lineNumbers: index => numberFor(lines.get(index)),
      lineNumbersMinChars: width,
      glyphMargin: false,
    })
    return [
      code.onMouseDown(event => {
        const { type } = event.target
        if (
          !interactive ||
          !event.event.leftButton ||
          (type !== editor.MouseTargetType.GUTTER_LINE_NUMBERS &&
            type !== editor.MouseTargetType.GUTTER_LINE_DECORATIONS &&
            type !== editor.MouseTargetType.GUTTER_VIEW_ZONE)
        ) {
          return
        }
        start = end = patchIndex(
          code,
          event.target,
          event.event.browserEvent.clientY
        )
        if (start !== undefined) {
          event.event.preventDefault()
        }
      }),
      code.onContextMenu(event => {
        event.event.preventDefault()
        showMenu(
          code,
          event.event.browserEvent,
          patchIndex(code, event.target, event.event.browserEvent.clientY)
        )
      }),
    ]
  }

  const listeners = [
    ...connect(original, model.originalLines),
    ...connect(modified, model.modifiedLines),
  ]
  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      cancel()
    }
    if (!interactive || event.key !== ' ' || event.repeat) {
      return
    }
    const code = original.hasTextFocus() ? original : modified
    if (code.hasTextFocus()) {
      const lines =
        code === original ? model.originalLines : model.modifiedLines
      const index = lines.get(code.getPosition().lineNumber)?.patchIndex
      if (index !== undefined) {
        event.preventDefault()
        onIncludeChanged(selection.withToggleLineSelection(index))
      }
    }
  }
  host.addEventListener('keydown', onKeyDown, true)
  window.addEventListener('mousemove', updateEnd, true)
  window.addEventListener('mouseup', finish, true)
  window.addEventListener('blur', cancel)
  return () => {
    host.removeEventListener('keydown', onKeyDown, true)
    window.removeEventListener('mousemove', updateEnd, true)
    window.removeEventListener('mouseup', finish, true)
    window.removeEventListener('blur', cancel)
    for (const listener of listeners) {
      listener.dispose()
    }
  }
}

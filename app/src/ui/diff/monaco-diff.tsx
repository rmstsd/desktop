import * as React from 'react'
import { Button, Flex, Typography } from 'antd'
import type { editor } from 'monaco-editor/esm/vs/editor/editor.api.js'
import type { DiffSelection, ITextDiff } from '../../models/diff'
import {
  WorkingDirectoryFileChange,
  type CommittedFileChange,
} from '../../models/status'
import { desktopToken as token } from '../lib/antd-theme'
import { Octicon } from '../octicons'
import {
  arrowDown,
  arrowUp,
  fold,
  search,
  unfold,
} from '../octicons/octicons.generated'
import { DiffContentsWarning } from './diff-contents-warning'
import { createDocument, createDiffEditor, revealChange } from './monaco-editor'
import { createMonacoDiffModel, type IMonacoDiffModel } from './monaco-diff-model'
import { bindDiffGutter } from './monaco-diff-gutter'
import type { IFileContents } from './syntax-highlighting'

interface IMonacoDiffProps {
  readonly file: WorkingDirectoryFileChange | CommittedFileChange
  readonly fileContents: IFileContents | null
  readonly diff: ITextDiff
  readonly readOnly: boolean
  readonly isLoadingDiff: boolean
  readonly showSideBySideDiff: boolean
  readonly hideWhitespaceInDiff: boolean
  readonly showDiffCheckMarks: boolean
  readonly onIncludeChanged?: (selection: DiffSelection) => void
  readonly onDiscardChanges?: (
    diff: ITextDiff,
    selection: DiffSelection
  ) => void
}

interface IPreparedDiff {
  readonly model: IMonacoDiffModel
  readonly viewModel: editor.IDiffEditorViewModel
}

function disposeDiff({ viewModel }: IPreparedDiff) {
  const { original, modified } = viewModel.model
  viewModel.dispose()
  original.dispose()
  modified.dispose()
}

function find(view: editor.IStandaloneDiffEditor) {
  const original = view.getOriginalEditor()
  const target = original.hasTextFocus() ? original : view.getModifiedEditor()
  target.focus()
  target.getAction('actions.find')?.run()
}

/** Reuse the editor and scroll position across selection and layout changes. */
export function MonacoDiff(props: IMonacoDiffProps) {
  const {
    file,
    diff,
    fileContents,
    hideWhitespaceInDiff,
    showSideBySideDiff,
    readOnly,
    isLoadingDiff,
    showDiffCheckMarks,
    onIncludeChanged,
    onDiscardChanges,
  } = props
  const container = React.useRef<HTMLDivElement>(null)
  const view = React.useRef<editor.IStandaloneDiffEditor>(null)
  const attached = React.useRef<IPreparedDiff>(null)
  const [prepared, setPrepared] = React.useState<IPreparedDiff | null>(null)
  const [changes, setChanges] = React.useState<readonly editor.ILineChange[]>([])
  const [index, setIndex] = React.useState(0)
  const [expanded, setExpanded] = React.useState(false)
  const model = React.useMemo(
    () => createMonacoDiffModel(diff, fileContents, hideWhitespaceInDiff),
    [diff, fileContents, hideWhitespaceInDiff]
  )
  const selection =
    !readOnly &&
    !hideWhitespaceInDiff &&
    file instanceof WorkingDirectoryFileChange
      ? file.selection
      : undefined
  const canExpand = (prepared?.model ?? model).hasAdditionalContext
  const ready = !isLoadingDiff && prepared?.model === model

  function navigate(to: number) {
    if (changes[to]) {
      revealChange(view.current, changes[to])
      setIndex(to)
    }
  }

  React.useLayoutEffect(() => {
    const host = container.current
    const widget = createDiffEditor(host)
    view.current = widget
    const onFind = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.shiftKey ||
        !(__DARWIN__ ? event.metaKey : event.ctrlKey) ||
        event.key.toLowerCase() !== 'f' ||
        (document.querySelector('.ant-modal') && !host.closest('.ant-modal'))
      ) {
        return
      }
      event.preventDefault()
      find(widget)
    }
    const selectAll = (event: Event) => {
      const original = widget.getOriginalEditor()
      const target = original.hasTextFocus()
        ? original
        : widget.getModifiedEditor()
      const text = target.getModel()
      if (text && target.hasTextFocus()) {
        event.preventDefault()
        target.setSelection(text.getFullModelRange())
      }
    }
    host.addEventListener('select-all', selectAll)
    window.addEventListener('keydown', onFind)
    return () => {
      window.removeEventListener('keydown', onFind)
      host.removeEventListener('select-all', selectAll)
      view.current = null
      widget.dispose()
      if (attached.current) {
        disposeDiff(attached.current)
        attached.current = null
      }
    }
  }, [])

  React.useLayoutEffect(() => {
    view.current.updateOptions({
      renderSideBySide: showSideBySideDiff,
      ignoreTrimWhitespace: hideWhitespaceInDiff,
      hideUnchangedRegions: {
        enabled: !expanded && canExpand,
        contextLineCount: 3,
        minimumLineCount: 1,
      },
    })
  }, [showSideBySideDiff, hideWhitespaceInDiff, expanded, canExpand])

  React.useLayoutEffect(() => {
    if (isLoadingDiff || attached.current?.model === model) {
      return
    }
    // Compute folds and line changes off screen. Keep the visible editor
    // attached until a complete replacement is ready to paint.
    const viewModel = view.current.createViewModel({
      original: createDocument(file.path, model.original),
      modified: createDocument(file.path, model.modified),
    })
    const next = { model, viewModel }
    let cancelled = false
    viewModel.waitForDiff().then(() => {
      if (!cancelled) {
        setPrepared(next)
      }
    })
    return () => {
      cancelled = true
      if (attached.current !== next && !viewModel.model.original.isDisposed()) {
        disposeDiff(next)
      }
    }
  }, [file.path, model, isLoadingDiff])

  React.useLayoutEffect(() => {
    if (!ready || attached.current === prepared) {
      return
    }
    const widget = view.current
    const previous = attached.current
    widget.setModel(prepared.viewModel)
    attached.current = prepared
    if (previous) {
      disposeDiff(previous)
    }
    const lines = widget.getLineChanges() ?? []
    setChanges(lines)
    setIndex(0)
    setExpanded(false)
    if (lines.length) {
      revealChange(widget, lines[0])
    }
  }, [prepared, ready])

  React.useLayoutEffect(() => {
    // Disconnect old patch actions without changing the visible line numbers.
    if (!ready) {
      return
    }
    const widget = view.current
    const disconnect = bindDiffGutter(widget, {
      diff,
      model,
      selection,
      showDiffCheckMarks,
      showSideBySideDiff,
      onIncludeChanged,
      onDiscardChanges,
    })
    // setModel clears Monaco's line nodes and normally repaints next frame.
    // Paint both sides with their final gutters before the browser can paint.
    widget.getOriginalEditor().render()
    widget.getModifiedEditor().render()
    return disconnect
  }, [
    ready,
    diff,
    model,
    selection,
    showDiffCheckMarks,
    showSideBySideDiff,
    onIncludeChanged,
    onDiscardChanges,
    expanded,
  ])

  return (
    <Flex
      className="monaco-diff-view"
      vertical={true}
      style={{ flex: 1, minHeight: 0, minWidth: 0 }}
    >
      <DiffContentsWarning diff={diff} />
      <Flex
        className="diff-navigation"
        align="center"
        gap={token.marginXXS}
        style={{
          flex: 'none',
          paddingInline: token.paddingXS,
          paddingBlock: token.paddingXXS,
          borderBottom: `${token.lineWidth}px solid ${token.colorBorderSecondary}`,
          background: token.colorBgLayout,
        }}
      >
        <Typography.Text
          type="secondary"
          ellipsis={true}
          style={{ flex: 1, minWidth: 0, marginLeft: token.marginXXS }}
        >
          {selection ? '点击行号选择更改，右键操作代码块' : '只读'}
        </Typography.Text>
        {canExpand && (
          <Button
            type="text"
            size="small"
            title={expanded ? '收起未更改的行' : '展开整个文件'}
            icon={<Octicon symbol={expanded ? fold : unfold} />}
            onClick={() => setExpanded(value => !value)}
          />
        )}
        <Button
          type="text"
          size="small"
          title="上一处更改"
          icon={<Octicon symbol={arrowUp} />}
          disabled={index === 0}
          onClick={() => navigate(index - 1)}
        />
        <Button
          type="text"
          size="small"
          title="下一处更改"
          icon={<Octicon symbol={arrowDown} />}
          disabled={index + 1 >= changes.length}
          onClick={() => navigate(index + 1)}
        />
        <Button
          type="text"
          size="small"
          title="查找"
          icon={<Octicon symbol={search} />}
          onClick={() => find(view.current)}
        />
      </Flex>
      <div
        ref={container}
        className="diff-editor-host"
        style={{ flex: 1, minHeight: 0, minWidth: 0, overflow: 'hidden' }}
      />
    </Flex>
  )
}

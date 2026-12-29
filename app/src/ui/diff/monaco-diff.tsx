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
import { createDocument, createDiffEditor } from './monaco-editor'
import { createMonacoDiffModel } from './monaco-diff-model'
import { bindDiffGutter } from './monaco-diff-gutter'
import type { IFileContents } from './syntax-highlighting'

interface IMonacoDiffProps {
  readonly file: WorkingDirectoryFileChange | CommittedFileChange
  readonly fileContents: IFileContents | null
  readonly diff: ITextDiff
  readonly readOnly: boolean
  readonly showSideBySideDiff: boolean
  readonly hideWhitespaceInDiff: boolean
  readonly showDiffCheckMarks: boolean
  readonly onIncludeChanged?: (selection: DiffSelection) => void
  readonly onDiscardChanges?: (
    diff: ITextDiff,
    selection: DiffSelection
  ) => void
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
    showDiffCheckMarks,
    onIncludeChanged,
    onDiscardChanges,
  } = props
  const container = React.useRef<HTMLDivElement>(null)
  const view = React.useRef<editor.IStandaloneDiffEditor>(null)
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
  const canExpand = model.hasAdditionalContext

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
    }
  }, [])

  React.useLayoutEffect(() => {
    const widget = view.current
    const original = createDocument(file.path, model.original)
    const modified = createDocument(file.path, model.modified)
    setExpanded(false)
    widget.setModel({ original, modified })
    widget.revealFirstDiff()
    return () => {
      // Disconnect the pair before releasing the models on a file switch.
      view.current?.setModel(null)
      original.dispose()
      modified.dispose()
    }
  }, [file.path, model])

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

  React.useLayoutEffect(
    () =>
      bindDiffGutter(view.current, {
        diff,
        model,
        selection,
        showDiffCheckMarks,
        showSideBySideDiff,
        onIncludeChanged,
        onDiscardChanges,
      }),
    [
      diff,
      model,
      selection,
      showDiffCheckMarks,
      showSideBySideDiff,
      onIncludeChanged,
      onDiscardChanges,
      expanded,
    ]
  )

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
          onClick={() => view.current.goToDiff('previous')}
        />
        <Button
          type="text"
          size="small"
          title="下一处更改"
          icon={<Octicon symbol={arrowDown} />}
          onClick={() => view.current.goToDiff('next')}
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

import {
  editor,
  languages,
  Uri,
} from 'monaco-editor/esm/vs/editor/editor.api.js'
import 'monaco-editor/esm/vs/editor/browser/coreCommands.js'
import 'monaco-editor/esm/vs/editor/browser/widget/diffEditor/diffEditor.contribution.js'
import 'monaco-editor/esm/vs/editor/contrib/clipboard/browser/clipboard.js'
import 'monaco-editor/esm/vs/editor/contrib/find/browser/findController.js'
import 'monaco-editor/esm/vs/editor/contrib/tokenization/browser/tokenization.js'
import 'monaco-editor/esm/vs/base/browser/ui/codicons/codicon/codicon.css'
import 'monaco-editor/esm/vs/base/browser/ui/codicons/codicon/codicon-modifiers.css'
import 'monaco-editor/esm/vs/basic-languages/typescript/typescript.contribution.js'
import 'monaco-editor/esm/vs/basic-languages/javascript/javascript.contribution.js'
import 'monaco-editor/esm/vs/basic-languages/css/css.contribution.js'
import 'monaco-editor/esm/vs/basic-languages/scss/scss.contribution.js'
import 'monaco-editor/esm/vs/basic-languages/less/less.contribution.js'
import 'monaco-editor/esm/vs/basic-languages/html/html.contribution.js'
import 'monaco-editor/esm/vs/basic-languages/xml/xml.contribution.js'
import 'monaco-editor/esm/vs/basic-languages/markdown/markdown.contribution.js'
import 'monaco-editor/esm/vs/basic-languages/yaml/yaml.contribution.js'
import 'monaco-editor/esm/vs/basic-languages/ini/ini.contribution.js'
import 'monaco-editor/esm/vs/basic-languages/shell/shell.contribution.js'
import 'monaco-editor/esm/vs/basic-languages/powershell/powershell.contribution.js'
import 'monaco-editor/esm/vs/basic-languages/bat/bat.contribution.js'
import 'monaco-editor/esm/vs/basic-languages/dockerfile/dockerfile.contribution.js'
import 'monaco-editor/esm/vs/basic-languages/python/python.contribution.js'
import 'monaco-editor/esm/vs/basic-languages/ruby/ruby.contribution.js'
import 'monaco-editor/esm/vs/basic-languages/cpp/cpp.contribution.js'
import 'monaco-editor/esm/vs/basic-languages/csharp/csharp.contribution.js'
import 'monaco-editor/esm/vs/basic-languages/go/go.contribution.js'
import 'monaco-editor/esm/vs/basic-languages/java/java.contribution.js'
import 'monaco-editor/esm/vs/basic-languages/kotlin/kotlin.contribution.js'
import 'monaco-editor/esm/vs/basic-languages/rust/rust.contribution.js'
import 'monaco-editor/esm/vs/basic-languages/php/php.contribution.js'
import 'monaco-editor/esm/vs/basic-languages/swift/swift.contribution.js'
import 'monaco-editor/esm/vs/basic-languages/sql/sql.contribution.js'
import { createTokenizationSupport } from 'monaco-editor/esm/vs/language/json/tokenization.js'
import { encodePathAsUrl } from '../../lib/path'
import { desktopToken as token } from '../lib/antd-theme'

// Load the packaged worker directly in both development and production.
globalThis.MonacoEnvironment = {
  getWorker: () =>
    new Worker(encodePathAsUrl(__dirname, 'monaco-diff-worker.js')),
}
languages.register({ id: 'json', extensions: ['.json', '.jsonc', '.jsonl'] })
languages.setTokensProvider('json', createTokenizationSupport(true))

const theme = 'desktop-diff'
editor.defineTheme(theme, {
  base: 'vs',
  inherit: true,
  rules: [],
  colors: {
    'editor.background': token.colorBgContainer,
    'editor.foreground': token.colorText,
    'editor.selectionBackground': token.colorPrimaryBgHover,
    'editor.inactiveSelectionBackground': token.colorPrimaryBg,
    'editorLineNumber.foreground': token.colorTextQuaternary,
    'editorLineNumber.activeForeground': token.colorPrimary,
    'editorGutter.background': token.colorBgLayout,
    'editorWidget.background': token.colorBgElevated,
    'editorWidget.border': token.colorBorderSecondary,
    // Monaco paints its diff decorations over the text selection.
    'diffEditor.insertedLineBackground': token.colorSuccessBorder + '40',
    'diffEditor.removedLineBackground': token.colorErrorBorder + '30',
    'diffEditor.insertedTextBackground': token.colorSuccessBorder + '66',
    'diffEditor.removedTextBackground': token.colorErrorBorder + '66',
    'diffEditorGutter.insertedLineBackground': token.colorSuccessBg,
    'diffEditorGutter.removedLineBackground': token.colorErrorBg,
    'diffEditor.diagonalFill': token.colorBorderSecondary,
    'diffEditor.unchangedRegionBackground': token.colorBgLayout,
    'diffEditor.unchangedRegionForeground': token.colorTextSecondary,
    'diffEditor.border': token.colorBorderSecondary,
  },
})

/** Create a read-only comparison. Patch operations are handled by Desktop. */
export function createDiffEditor(element: HTMLElement) {
  return editor.createDiffEditor(element, {
    theme,
    automaticLayout: true,
    readOnly: true,
    originalEditable: false,
    domReadOnly: true,
    fontFamily: token.fontFamilyCode,
    fontSize: token.fontSize,
    lineHeight: token.controlHeightSM,
    padding: { top: token.paddingXS, bottom: token.paddingXS },
    minimap: { enabled: false },
    stickyScroll: { enabled: false },
    guides: { indentation: false },
    renderLineHighlight: 'none',
    // Moving to the first change should not start a delayed word search on
    // a read-only model that can be replaced by the next file immediately.
    occurrencesHighlight: 'off',
    lineNumbersMinChars: 3,
    lineDecorationsWidth: token.sizeLG,
    contextmenu: false,
    scrollBeyondLastLine: false,
    scrollbar: {
      alwaysConsumeMouseWheel: false,
      verticalScrollbarSize: token.sizeSM,
      horizontalScrollbarSize: token.sizeSM,
    },
    diffAlgorithm: 'advanced',
    useInlineViewWhenSpaceIsLimited: false,
    diffWordWrap: 'off',
    renderMarginRevertIcon: false,
    renderGutterMenu: false,
    renderOverviewRuler: false,
    hideUnchangedRegions: { enabled: true, contextLineCount: 3 },
  })
}

let nextDocumentId = 0

/** Keep repeated views of the same path independent, even in a dialog. */
export function createDocument(path: string, text: string) {
  const uri = Uri.from({
    scheme: 'inmemory',
    path: `/diff-${nextDocumentId++}/${path.replaceAll('\\', '/')}`,
  })
  return editor.createModel(text, undefined, uri)
}

/** Monaco's built-in goToDiff wraps around at both ends. */
export function revealChange(
  view: editor.IStandaloneDiffEditor,
  change: editor.ILineChange
) {
  const code = view.getModifiedEditor()
  // Deletions are anchored after the last unchanged line, including at EOF.
  const lineNumber = Math.min(
    change.modifiedStartLineNumber + (change.modifiedEndLineNumber === 0 ? 1 : 0),
    code.getModel().getLineCount()
  )
  code.setPosition({ lineNumber, column: 1 })
  code.revealLineInCenter(lineNumber, editor.ScrollType.Immediate)
}

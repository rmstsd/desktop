import type * as React from 'react'
import * as ipcRenderer from '../../lib/ipc-renderer'
import type { ISpellingSuggestions } from '../../lib/ipc-shared'
import { showContextualMenu, type IMenuItem } from '../../lib/menu-item'
import { applySpellingAction, pasteIntoSelection } from '../main-process-proxy'

type TextField = HTMLInputElement | HTMLTextAreaElement

function editCommands(field: TextField): IMenuItem[] {
  const modifier = __DARWIN__ ? '⌘' : 'Ctrl+'
  const selected =
    field.selectionStart === null
      ? document.queryCommandEnabled?.('copy') === true
      : field.selectionStart !== field.selectionEnd
  const editable = !field.readOnly
  const canCopy = selected && field.type !== 'password'
  const command = (
    label: string,
    name: string,
    enabled: boolean,
    shortcut?: string
  ): IMenuItem => ({
    label,
    shortcut,
    enabled,
    action: () => {
      if (document.activeElement !== field) return
      // Native editing commands preserve Chromium's undo stack and input events.
      if (name === 'paste') pasteIntoSelection()
      else document.execCommand(name)
    },
  })

  return [
    command(
      '撤销',
      'undo',
      editable && document.queryCommandEnabled?.('undo') === true,
      modifier + 'Z'
    ),
    command(
      '重做',
      'redo',
      editable && document.queryCommandEnabled?.('redo') === true,
      __DARWIN__ ? '⇧⌘Z' : 'Ctrl+Y'
    ),
    { type: 'separator' },
    command('剪切', 'cut', editable && canCopy, modifier + 'X'),
    command('复制', 'copy', canCopy, modifier + 'C'),
    command('粘贴', 'paste', editable, modifier + 'V'),
    command('删除', 'delete', editable && selected),
    { type: 'separator' },
    command('全选', 'selectAll', field.value.length > 0, modifier + 'A'),
  ]
}

function spellingItems({
  word,
  suggestions,
  languageLabel,
}: ISpellingSuggestions): IMenuItem[] {
  const items: IMenuItem[] = suggestions.map(suggestion => ({
    label: suggestion,
    action: () => applySpellingAction({ type: 'replace', suggestion }),
  }))
  items.push({
    label: '添加到词典',
    action: () => applySpellingAction({ type: 'add', word }),
  })
  if (languageLabel) {
    items.push({
      label: languageLabel,
      action: () => applySpellingAction({ type: 'switch-language' }),
    })
  }
  return items
}

export function showEditMenu(
  event: React.MouseEvent | MouseEvent,
  spellcheck?: { enabled: boolean; toggle: IMenuItem }
) {
  const field = event.target
  if (
    !(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)
  ) {
    return
  }
  event.stopPropagation()
  if (!spellcheck?.enabled) event.preventDefault()
  if (field.disabled) return
  if (document.activeElement !== field) field.focus({ preventScroll: true })

  const items = editCommands(field)
  if (spellcheck) items.push({ type: 'separator' }, spellcheck.toggle)
  if (!spellcheck?.enabled) return showContextualMenu(items, event)

  // The DOM event must reach Chromium for it to produce spelling suggestions.
  // Display the edit commands now, even if no misspelling is reported.
  const { clientX, clientY } = event
  let receive: (
    event: Electron.IpcRendererEvent,
    data: ISpellingSuggestions
  ) => void
  const update = new Promise<IMenuItem[]>(resolve => {
    receive = (_, data) => {
      // Ignore a previous right-click's response. Allow for rounding on zoomed displays.
      if (Math.abs(data.x - clientX) > 2 || Math.abs(data.y - clientY) > 2) {
        return
      }
      resolve([...items, { type: 'separator' }, ...spellingItems(data)])
    }
    ipcRenderer.on('spelling-suggestions', receive)
  })
  return showContextualMenu(items, event, update).finally(() =>
    ipcRenderer.removeListener('spelling-suggestions', receive)
  )
}

/** Inputs without a dedicated handler, excluding editors with their own menus. */
export function onTextFieldContextMenu(event: MouseEvent) {
  const target = event.target
  if (
    !event.defaultPrevented &&
    target instanceof Element &&
    target.matches(
      'textarea,input:is([type=text],[type=search],[type=password],[type=url],[type=tel],[type=email],:not([type]))'
    ) &&
    !target.closest('.monaco-editor,.xterm')
  ) {
    showEditMenu(event)
  }
}

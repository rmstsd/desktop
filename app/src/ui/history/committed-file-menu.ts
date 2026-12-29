import * as Path from 'path'
import type { MouseEvent } from 'react'
import { getDotComAPIEndpoint } from '../../lib/api'
import { revealInFileManager } from '../../lib/app-shell'
import { showContextualMenu, type IMenuItem } from '../../lib/menu-item'
import { pathExists } from '../../lib/path-exists'
import type { Repository } from '../../models/repository'
import type { Dispatcher } from '../dispatcher'
import {
  CopyFilePathLabel,
  CopyRelativeFilePathLabel,
  DefaultEditorLabel,
  OpenWithDefaultProgramLabel,
  RevealInFileManagerLabel,
} from '../lib/context-menu'
import { getDefaultFileAction } from '../lib/default-file-action'
import { openFile } from '../lib/open-file'
import { writeClipboardText } from '../main-process-proxy'

interface ICommittedFileMenu {
  readonly repository: Repository
  readonly path: string
  readonly dispatcher: Dispatcher
  readonly externalEditorLabel?: string
  readonly openInEditor: (fullPath: string) => void
  readonly viewOnGitHub?: () => void
}

/** History and pull requests share the same file actions and disk check. */
export function showCommittedFileMenu(
  event: MouseEvent,
  options: ICommittedFileMenu
) {
  event.preventDefault()
  const { repository, path, externalEditorLabel, viewOnGitHub } = options
  const fullPath = Path.join(repository.path, path)
  const github = repository.gitHubRepository
  const enterprise = github && github.endpoint !== getDotComAPIEndpoint()
  const localActions: IMenuItem[] = [
    {
      label: RevealInFileManagerLabel,
      action: () => revealInFileManager(repository, path),
    },
    {
      label: externalEditorLabel
        ? `在 ${externalEditorLabel} 中打开`
        : DefaultEditorLabel,
      action: () => options.openInEditor(fullPath),
    },
    {
      label: OpenWithDefaultProgramLabel,
      enabled: getDefaultFileAction(fullPath) === 'open',
      action: () => openFile(fullPath, options.dispatcher),
    },
  ]
  const otherActions: IMenuItem[] = [
    { type: 'separator' },
    { label: CopyFilePathLabel, action: () => writeClipboardText(fullPath) },
    {
      label: CopyRelativeFilePathLabel,
      action: () => writeClipboardText(Path.normalize(path)),
    },
    { type: 'separator' },
    {
      label: enterprise ? '在 GitHub Enterprise 上查看' : '在 GitHub 上查看',
      action: viewOnGitHub,
      enabled: !!github && !!viewOnGitHub,
    },
  ]
  // Paths and remote links can be used while the working tree is being checked.
  const pending = localActions.map(item => ({ ...item, enabled: false }))
  return showContextualMenu(
    [...pending, ...otherActions],
    event,
    pathExists(fullPath).then(exists =>
      exists
        ? [...localActions, ...otherActions]
        : [
            { label: '磁盘上不存在此文件', enabled: false },
            ...pending.slice(1),
            ...otherActions,
          ]
    )
  )
}

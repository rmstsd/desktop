import { formatPath } from '../../lib/path'
import { shell } from '../../lib/app-shell'
import { Dispatcher } from '../dispatcher'
import { getDefaultFileAction } from './default-file-action'

/**
 * Opens a repository file with its default program, or reveals it when default
 * opening is restricted.
 */
export async function openFile(
  fullPath: string,
  dispatcher: Dispatcher
): Promise<void> {
  if (getDefaultFileAction(fullPath) === 'reveal') {
    await shell.showItemInFolder(fullPath)
    return
  }

  const errorMessage = await shell.openPath(fullPath)

  if (errorMessage !== '') {
    const error = {
      name: 'no-external-program',
      message: `无法使用外部程序打开文件 ${formatPath(fullPath)}。请检查是否已为此文件类型设置默认应用。`,
    }
    await dispatcher.postError(error)
  }
}

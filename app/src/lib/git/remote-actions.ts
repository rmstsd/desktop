import type { IRemote } from '../../models/remote'
import type { Repository } from '../../models/repository'
import { git } from './core'
import { getRemoteURL, setRemoteURL } from './remote'

export type RemoteChange =
  | { kind: 'remove' }
  | { kind: 'edit'; name: string; url: string }

export async function applyRemoteChange(
  repository: Repository,
  remote: IRemote,
  change: RemoteChange
) {
  const { name, url } = remote
  if ((await getRemoteURL(repository, name)) !== url) {
    throw new Error('远程仓库配置已变化，请重新打开菜单。')
  }

  if (change.kind === 'remove') {
    // Unlike background cleanup, an explicit removal must report Git errors.
    await git(['remote', 'remove', '--', name], repository.path, 'removeRemote')
    return
  }

  const rename = (from: string, to: string) =>
    git(['remote', 'rename', '--', from, to], repository.path, 'renameRemote')
  const renamed = change.name !== name
  if (renamed) await rename(name, change.name)
  if (change.url !== url) {
    try {
      await setRemoteURL(repository, change.name, change.url)
    } catch (error) {
      if (renamed) await rename(change.name, name)
      throw error
    }
  }
}

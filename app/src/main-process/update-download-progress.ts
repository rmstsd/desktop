import { stat } from 'fs/promises'
import { join } from 'path'
import { setTimeout as delay } from 'timers/promises'
import type { IUpdateDownloadProgress } from '../lib/ipc-shared'

// Our Windows release workflow publishes exactly one full package. Never
// resolve arbitrary paths or URLs from a RELEASES file on the local disk.
const fullPackagePattern =
  /^[a-f0-9]{40}[ \t]+(GitHubDesktop-\d+\.\d+\.\d+-full\.nupkg)[ \t]+(\d+)$/i

/** Observe Squirrel.Windows without taking over its download or validation. */
export async function trackUpdateDownload(
  packagesDirectory: string,
  fetchReleases: (signal: AbortSignal) => Promise<Response>,
  signal: AbortSignal,
  onProgress: (progress: IUpdateDownloadProgress | undefined) => void
) {
  const startedAt = Date.now()
  let lastSize: number | undefined
  try {
    const response = await fetchReleases(
      AbortSignal.any([signal, AbortSignal.timeout(15000)])
    )
    if (!response.ok || signal.aborted) {
      return
    }

    const match = fullPackagePattern.exec((await response.text()).trim())
    if (!match) {
      return
    }
    const totalBytes = Number(match[2])
    if (!Number.isSafeInteger(totalBytes) || totalBytes <= 0) {
      return
    }

    const packagePath = join(packagesDirectory, match[1])
    while (!signal.aborted) {
      let receivedBytes = 0
      try {
        const file = await stat(packagePath)
        // A previous attempt may have left a partial or complete file.
        if (file.mtimeMs >= startedAt && file.isFile()) {
          receivedBytes = file.size
        }
      } catch (error) {
        // Squirrel creates the file after announcing the update.
        if (error.code !== 'ENOENT') {
          throw error
        }
      }
      if (signal.aborted) {
        return
      }
      if (receivedBytes !== lastSize) {
        onProgress({ receivedBytes, totalBytes })
        lastSize = receivedBytes
      }
      if (receivedBytes >= totalBytes) {
        return
      }
      await delay(500, undefined, { signal })
    }
  } catch (error) {
    // Progress is optional. Only the native updater can fail an update.
    if (!signal.aborted) {
      log.warn('Unable to track update download progress', error)
      if (lastSize !== undefined) {
        onProgress(undefined)
      }
    }
  }
}

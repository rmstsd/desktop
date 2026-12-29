import assert from 'node:assert/strict'
import { it } from 'node:test'
import { setImmediate } from 'node:timers/promises'
import { ipcRenderer } from 'electron'
import type { IUpdateState } from '../../src/ui/lib/update-store'
import { MockIPC } from '../helpers/mock-ipc'

it('只在下载期间通知进度，失败重试或准备就绪后丢弃旧进度', async t => {
  const previous = { __WIN32__, __DARWIN__, __CHANGELOG_URL__ }
  Object.assign(globalThis, {
    __WIN32__: true,
    __DARWIN__: false,
    __CHANGELOG_URL__: '',
  })
  t.after(() => Object.assign(globalThis, previous))

  // The singleton subscribes to the main process when its module is loaded.
  const ipc = new MockIPC()
  ipc.onInvoke('check-for-updates', async () => undefined)
  t.mock.method(ipcRenderer, 'on', ipc.on.bind(ipc))
  t.mock.method(ipcRenderer, 'invoke', ipc.invoke.bind(ipc))
  const { updateStore, UpdateStatus } = await import(
    '../../src/ui/lib/update-store'
  )
  const changes: IUpdateState[] = []
  const subscription = updateStore.onDidChange(state => changes.push(state))
  t.after(() => subscription.dispose())

  const progress = { receivedBytes: 25, totalBytes: 100 }
  const channel = 'auto-updater-download-progress'
  await updateStore.checkForUpdates(true, false)
  const checkingCount = changes.length
  ipc.emit(channel, progress)
  assert.equal(changes.length, checkingCount)
  assert.equal(updateStore.state.downloadProgress, undefined)

  ipc.emit('auto-updater-update-available')
  ipc.emit(channel, progress)
  assert.deepEqual(changes.at(-1)?.downloadProgress, progress)
  ipc.emit(channel, undefined)
  assert.equal(changes.at(-1)?.downloadProgress, undefined)
  assert.equal(updateStore.state.status, UpdateStatus.UpdateAvailable)

  ipc.emit(channel, progress)
  ipc.emit('auto-updater-error', new Error('下载中断'))
  assert.equal(updateStore.state.status, UpdateStatus.UpdateNotChecked)
  assert.equal(updateStore.state.downloadProgress, undefined)

  await updateStore.checkForUpdates(false, true)
  assert.equal(ipc.getInvokes('check-for-updates').length, 2)
  ipc.emit('auto-updater-update-available')
  assert.equal(updateStore.state.downloadProgress, undefined)
  const completed = { receivedBytes: 100, totalBytes: 100 }
  ipc.emit(channel, completed)
  assert.equal(updateStore.state.status, UpdateStatus.UpdateAvailable)
  assert.deepEqual(updateStore.state.downloadProgress, completed)

  ipc.emit('auto-updater-update-downloaded')
  await setImmediate()
  assert.equal(updateStore.state.status, UpdateStatus.UpdateReady)
  assert.equal(updateStore.state.downloadProgress, undefined)
  const readyCount = changes.length
  ipc.emit(channel, progress)
  assert.equal(changes.length, readyCount)
})

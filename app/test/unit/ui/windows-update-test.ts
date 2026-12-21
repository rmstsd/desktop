import assert from 'node:assert/strict'
import { it } from 'node:test'
import { ipcRenderer } from 'electron'
import { UpdateStatus, updateStore } from '../../../src/ui/lib/update-store'

it('uses the same Windows feed for automatic and manual checks', async t => {
  const original = { __WIN32__, __UPDATES_URL__, __CHANGELOG_URL__ }
  const feed = 'https://github.com/example/desktop/releases/latest/download'
  Object.assign(globalThis, {
    __WIN32__: true,
    __UPDATES_URL__: feed,
    __CHANGELOG_URL__: '',
  })
  t.after(() => {
    Object.assign(globalThis, original)
  })

  const invoke = t.mock.method(ipcRenderer, 'invoke', async () => undefined)
  const launchCheck = updateStore.checkForUpdates(true, false)
  await updateStore.checkForUpdates(false, true)
  await launchCheck
  assert.equal(invoke.mock.callCount(), 1)
  assert.equal(updateStore.state.status, UpdateStatus.CheckingForUpdates)

  await updateStore['onUpdateNotAvailable']()
  assert.equal(updateStore.state.status, UpdateStatus.UpdateNotAvailable)
  await updateStore.checkForUpdates(false, true)
  updateStore['onUpdateAvailable']()
  await updateStore.checkForUpdates(false, true)
  assert.equal(updateStore.state.status, UpdateStatus.UpdateAvailable)

  assert.deepEqual(
    invoke.mock.calls.map(call => call.arguments),
    [
      ['check-for-updates', feed],
      ['check-for-updates', feed],
    ]
  )
  await updateStore['onUpdateNotAvailable']()
})

it('allows retry after a failed update check', async t => {
  const errors = t.mock.fn()
  const subscription = updateStore.onError(errors)
  t.after(() => subscription.dispose())
  const invoke = t.mock.method(ipcRenderer, 'invoke', async () => {
    throw new Error('Update server unavailable')
  })
  await updateStore.checkForUpdates(false, true)
  assert.equal(updateStore.state.status, UpdateStatus.UpdateNotChecked)
  assert.equal(errors.mock.callCount(), 1)
  await updateStore.checkForUpdates(false, true)
  assert.equal(invoke.mock.callCount(), 2)
})

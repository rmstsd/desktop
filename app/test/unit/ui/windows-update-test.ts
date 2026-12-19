import assert from 'node:assert/strict'
import { it } from 'node:test'
import { ipcRenderer } from 'electron'
import { updateStore } from '../../../src/ui/lib/update-store'

it('uses the same Windows feed for automatic and manual checks', async t => {
  const original = { __WIN32__, __UPDATES_URL__ }
  const feed = 'https://github.com/example/desktop/releases/latest/download'
  Object.assign(globalThis, { __WIN32__: true, __UPDATES_URL__: feed })
  t.after(() => {
    Object.assign(globalThis, original)
  })

  const invoke = t.mock.method(ipcRenderer, 'invoke', async () => undefined)
  await updateStore.checkForUpdates(true, false)
  await updateStore.checkForUpdates(false, true)

  assert.deepEqual(
    invoke.mock.calls.map(call => call.arguments),
    [
      ['check-for-updates', feed],
      ['check-for-updates', feed],
    ]
  )
})

import assert from 'node:assert/strict'
import { it } from 'node:test'
import { ipcRenderer } from 'electron'
import { About } from '../../../src/ui/about'
import { UpdateStatus, updateStore } from '../../../src/ui/lib/update-store'
import { fireEvent, render, screen } from '../../helpers/ui/render'

it('shows update progress on the first check and offers installation when ready', t => {
  const original = { __RELEASE_CHANNEL__, __LINUX__ }
  const send = ipcRenderer.send
  t.after(() => {
    Object.assign(globalThis, original)
    ipcRenderer.send = send
  })
  Object.assign(globalThis, {
    __RELEASE_CHANNEL__: 'production',
    __LINUX__: false,
  })
  ipcRenderer.send = () => {}
  const check = t.mock.fn()
  const install = t.mock.fn()
  const dialog = (status: UpdateStatus) => (
    <About
      applicationName="GitHub Desktop"
      applicationVersion="4.0.1"
      applicationArchitecture="x64"
      onDismissed={() => {}}
      onCheckForNonStaggeredUpdates={check}
      onQuitAndInstall={install}
      onShowAcknowledgements={() => {}}
      onShowTermsAndConditions={() => {}}
      updateState={{ ...updateStore.state, status }}
    />
  )
  const view = render(dialog(UpdateStatus.UpdateNotChecked))
  fireEvent.click(screen.getByText('检查更新'))
  assert.equal(check.mock.callCount(), 1)
  view.rerender(dialog(UpdateStatus.CheckingForUpdates))
  assert.match(view.container.textContent ?? '', /正在检查更新/)
  assert.equal(view.container.querySelector('.dialog-error'), null)
  view.rerender(dialog(UpdateStatus.UpdateAvailable))
  assert.match(view.container.textContent ?? '', /正在下载更新/)
  assert.ok(view.container.querySelector('.update-download-progress-track'))
  assert.ok(view.container.querySelector('.update-download-progress-bar'))
  assert.ok(view.container.querySelector('.update-download-progress-track'))
  assert.ok(view.container.querySelector('.update-download-progress-bar'))
  view.rerender(dialog(UpdateStatus.UpdateReady))
  assert.equal(
    view.container.querySelector('.update-download-progress-track'),
    null
  )
  fireEvent.click(screen.getByText('退出并安装更新'))
  assert.equal(install.mock.callCount(), 1)
})

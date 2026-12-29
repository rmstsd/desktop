import assert from 'node:assert/strict'
import { beforeEach, describe, it, mock, type TestContext } from 'node:test'
import '../helpers/ui/setup'
import { fireEvent, render, waitFor } from '@testing-library/react'
import { ConfigProvider } from 'antd'
import { Branch, BranchType } from '../../src/models/branch'
import { Repository } from '../../src/models/repository'
import { DeleteBranch, DeleteRemoteBranch } from '../../src/ui/delete-branch'
import { desktopConfigProviderProps } from '../../src/ui/lib/antd-theme'
import { DialogStackContext } from '../../src/ui/window/modal-host'

const repository = new Repository('/repo', 1, null, false)
const tip = { sha: 'abc' }
const remote = new Branch(
  'upstream/release/ui',
  null,
  tip,
  BranchType.Remote,
  'refs/remotes/upstream/release/ui'
)
const local = new Branch(
  'ui',
  remote.name,
  tip,
  BranchType.Local,
  'refs/heads/ui'
)
const main = new Branch('main', null, tip, BranchType.Local, 'refs/heads/main')

function setup({
  remoteOnly = false,
  existsOnRemote = true,
  checkoutTarget,
  remove = async () => true,
}: {
  remoteOnly?: boolean
  existsOnRemote?: boolean
  checkoutTarget?: Branch
  remove?: () => Promise<boolean>
} = {}) {
  const deleteLocalBranch = mock.fn(remove)
  const deleteRemoteBranch = mock.fn(remove)
  const postError = mock.fn(async () => {})
  const onDeleted = mock.fn()
  const onDismissed = mock.fn()
  const props = {
    repository,
    dispatcher: { deleteLocalBranch, deleteRemoteBranch, postError },
    onDeleted,
    onDismissed,
  }
  const ui = render(
    <ConfigProvider {...desktopConfigProviderProps}>
      <DialogStackContext.Provider value={{ isTopMost: true }}>
        {remoteOnly ? (
          <DeleteRemoteBranch {...props} branch={remote} />
        ) : (
          <DeleteBranch
            {...props}
            branch={local}
            existsOnRemote={existsOnRemote}
            checkoutTarget={checkoutTarget}
          />
        )}
      </DialogStackContext.Provider>
    </ConfigProvider>
  )
  const confirm = ui.getByRole('button', { name: /^删除/ })
  const closed = () =>
    waitFor(() => assert.equal(onDismissed.mock.callCount(), 1))
  return {
    ui,
    confirm,
    closed,
    onDeleted,
    postError,
    deleteLocalBranch,
    deleteRemoteBranch,
  }
}

describe('分支删除确认', () => {
  beforeEach((t: TestContext) => {
    const getStyle = window.getComputedStyle.bind(window)
    t.mock.method(globalThis, 'getComputedStyle', (element: Element) =>
      getStyle(element)
    )
    Object.assign(window, {
      matchMedia: () => ({
        matches: false,
        addEventListener() {},
        removeEventListener() {},
      }),
    })
  })

  it('默认聚焦取消，提交表单不会删除分支', async () => {
    const { ui, confirm, deleteLocalBranch, onDeleted } = setup()
    const cancel = ui.getByRole('button', { name: '取消' })
    await waitFor(() => assert.equal(document.activeElement === cancel, true))
    const form = confirm.closest('form')
    assert.ok(form)
    fireEvent.submit(form)
    assert.equal(deleteLocalBranch.mock.callCount(), 0)
    assert.equal(onDeleted.mock.callCount(), 0)
  })

  it('提示切换目标并默认仅删本地分支，重复点击只能提交一次', async () => {
    const { ui, confirm, closed, deleteLocalBranch, onDeleted } = setup({
      checkoutTarget: main,
    })
    assert.ok(ui.getByText('main'))
    const checkbox = ui.getByRole('checkbox')
    assert.ok(checkbox instanceof HTMLInputElement)
    assert.equal(checkbox.checked, false)
    fireEvent.click(confirm)
    fireEvent.click(confirm)
    await closed()
    assert.equal(deleteLocalBranch.mock.callCount(), 1)
    assert.deepEqual(deleteLocalBranch.mock.calls[0].arguments, [
      repository,
      local,
      false,
    ])
    assert.deepEqual(onDeleted.mock.calls[0].arguments, [repository])
  })

  it('明确勾选后才同时删除显示的上游分支', async () => {
    const { ui, confirm, closed, deleteLocalBranch } = setup()
    fireEvent.click(ui.getByText(remote.name))
    fireEvent.click(confirm)
    await closed()
    assert.deepEqual(deleteLocalBranch.mock.calls[0].arguments, [
      repository,
      local,
      true,
    ])
  })

  it('上游已不存在时隐藏选项，删除失败时不触发成功回调', async () => {
    const { ui, confirm, closed, onDeleted, postError } = setup({
      existsOnRemote: false,
      remove: async () => false,
    })
    assert.equal(ui.queryByRole('checkbox'), null)
    fireEvent.click(confirm)
    await closed()
    assert.equal(onDeleted.mock.callCount(), 0)
    assert.equal(postError.mock.callCount(), 0)
  })

  it('删除远程分支时显示完整名称，不调用本地删除', async () => {
    const { ui, confirm, closed, deleteRemoteBranch, deleteLocalBranch } =
      setup({
        remoteOnly: true,
      })
    assert.ok(ui.getByText(remote.name))
    assert.equal(ui.queryByRole('checkbox'), null)
    fireEvent.click(confirm)
    await closed()
    assert.deepEqual(deleteRemoteBranch.mock.calls[0].arguments, [
      repository,
      remote,
    ])
    assert.equal(deleteLocalBranch.mock.callCount(), 0)
  })

  it('报告删除异常并关闭弹窗，不触发成功回调', async () => {
    const error = new Error('删除失败')
    const { confirm, closed, onDeleted, postError } = setup({
      remoteOnly: true,
      remove: async () => {
        throw error
      },
    })
    fireEvent.click(confirm)
    await closed()
    assert.deepEqual(postError.mock.calls[0].arguments, [error])
    assert.equal(onDeleted.mock.callCount(), 0)
  })
})

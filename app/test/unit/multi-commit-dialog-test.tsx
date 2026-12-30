import assert from 'node:assert/strict'
import { beforeEach, describe, it, type TestContext } from 'node:test'
import '../helpers/ui/setup'
import { fireEvent, render, waitFor } from '@testing-library/react'
import { ConfigProvider } from 'antd'
import { desktopConfigProviderProps } from '../../src/ui/lib/antd-theme'
import { DialogStackContext } from '../../src/ui/window/modal-host'
import { MultiCommitOperationKind } from '../../src/models/multi-commit-operation'
import { operationNames } from '../../src/ui/multi-commit-operation/operation-name'
import { ConfirmAbortDialog } from '../../src/ui/multi-commit-operation/dialog/confirm-abort-dialog'
import { ConfirmForcePush } from '../../src/ui/rebase/confirm-force-push'
import type { Dispatcher } from '../../src/ui/dispatcher'
import type { Repository } from '../../src/models/repository'

describe('提交操作确认弹窗', () => {
  beforeEach((t: TestContext) => {
    const getStyle = window.getComputedStyle.bind(window)
    t.mock.method(globalThis, 'getComputedStyle', (element: Element) =>
      getStyle(element)
    )
  })

  it('中止拣选时显示中文操作名，取消不会中止操作', async t => {
    const onCancel = t.mock.fn()
    const onAbort = t.mock.fn(async () => {})
    const ui = render(
      <ConfigProvider {...desktopConfigProviderProps}>
        <DialogStackContext.Provider value={{ isTopMost: true }}>
          <ConfirmAbortDialog
            operation={operationNames[MultiCommitOperationKind.CherryPick]}
            onReturnToConflicts={onCancel}
            onConfirmAbort={onAbort}
          />
        </DialogStackContext.Provider>
      </ConfigProvider>
    )

    assert.ok(ui.getByText('确认中止拣选提交'))
    const cancel = ui.getByRole('button', { name: '取消' })
    const form = cancel.closest('form')
    assert.ok(form)
    fireEvent.submit(form)
    fireEvent.click(cancel)
    assert.equal(onCancel.mock.callCount(), 1)
    assert.equal(onAbort.mock.callCount(), 0)
    fireEvent.click(ui.getByRole('button', { name: '中止拣选提交' }))
    await waitFor(() => assert.equal(onAbort.mock.callCount(), 1))
  })

  it('强制推送前保留远程分支名，明确确认后才执行并保存提示设置', async t => {
    const confirm = t.mock.fn()
    const push = t.mock.fn()
    const repository = {} as Repository
    const ui = render(
      <ConfigProvider {...desktopConfigProviderProps}>
        <DialogStackContext.Provider value={{ isTopMost: true }}>
          <ConfirmForcePush
            dispatcher={
              {
                setConfirmForcePushSetting: confirm,
                performForcePush: push,
              } as unknown as Dispatcher
            }
            repository={repository}
            upstreamBranch="origin/feature-a"
            askForConfirmationOnForcePush
            onDismissed={t.mock.fn()}
          />
        </DialogStackContext.Provider>
      </ConfigProvider>
    )

    assert.ok(ui.getByText('确定要强制推送吗？'))
    assert.ok(ui.getByText('origin/feature-a'))
    const cancel = ui.getByRole('button', { name: '取消' })
    const form = cancel.closest('form')
    assert.ok(form)
    fireEvent.submit(form)
    fireEvent.click(cancel)
    assert.equal(push.mock.callCount(), 0)
    assert.equal(confirm.mock.callCount(), 0)
    fireEvent.click(ui.getByLabelText('不再显示此提示'))
    fireEvent.click(ui.getByRole('button', { name: '强制推送' }))
    await waitFor(() => assert.equal(push.mock.callCount(), 1))
    assert.equal(push.mock.calls[0].arguments[0], repository)
    assert.equal(confirm.mock.calls[0].arguments[0], false)
  })
})

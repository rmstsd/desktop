import assert from 'node:assert/strict'
import { beforeEach, describe, it, type TestContext } from 'node:test'
import '../helpers/ui/setup'
import { fireEvent, render, waitFor } from '@testing-library/react'
import { ConfigProvider } from 'antd'
import { EditCopilotBYOKModelDialog } from '../../src/ui/copilot/edit-byok-model-dialog'
import { EditCopilotBYOKProviderDialog } from '../../src/ui/copilot/edit-byok-provider-dialog'
import type { Dispatcher } from '../../src/ui/dispatcher'
import { desktopConfigProviderProps } from '../../src/ui/lib/antd-theme'
import { DialogStackContext } from '../../src/ui/window/modal-host'

describe('Copilot 自定义模型', () => {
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

  it('显示中文校验和推理强度，保存时保留原始模型参数', async t => {
    const onSave = t.mock.fn()
    const ui = render(
      <ConfigProvider {...desktopConfigProviderProps}>
        <DialogStackContext.Provider value={{ isTopMost: true }}>
          <EditCopilotBYOKModelDialog
            model={{ id: 'model-a', name: '示例', reasoningEffort: 'xhigh' }}
            otherModelIds={['model-b']}
            onSave={onSave}
            onDismissed={t.mock.fn()}
          />
        </DialogStackContext.Provider>
      </ConfigProvider>
    )

    assert.ok(ui.getByLabelText('推理强度'))
    assert.ok(ui.getByText('极高'))
    const id = ui.getByDisplayValue('model-a')
    const save = ui.getByRole('button', { name: '保存' })
    fireEvent.change(id, { target: { value: 'model-b' } })
    fireEvent.click(save)
    await ui.findByText('已有其他模型使用标识符“model-b”。')
    assert.equal(onSave.mock.callCount(), 0)

    fireEvent.change(id, { target: { value: 'model-c' } })
    fireEvent.click(save)
    await waitFor(() => assert.equal(onSave.mock.callCount(), 1))
    assert.deepEqual(onSave.mock.calls[0].arguments[0], {
      id: 'model-c',
      name: '示例',
      reasoningEffort: 'xhigh',
    })
  })

  it('切换身份验证方式后不再提示可以留空', async t => {
    // rc-select 使用一次性消息通道，Node 中未关闭的端口会阻止测试进程退出。
    const { MessageChannel } = globalThis
    class TestMessageChannel extends MessageChannel {
      public constructor() {
        super()
        t.after(() => {
          this.port1.close()
          this.port2.close()
        })
      }
    }
    Object.assign(globalThis, { MessageChannel: TestMessageChannel })
    t.after(() => {
      Object.assign(globalThis, { MessageChannel })
    })

    const ui = render(
      <ConfigProvider {...desktopConfigProviderProps}>
        <DialogStackContext.Provider value={{ isTopMost: true }}>
          <EditCopilotBYOKProviderDialog
            dispatcher={{ showPopup: t.mock.fn() } as unknown as Dispatcher}
            provider={{
              id: 'test',
              name: '示例',
              type: 'openai',
              baseUrl: 'https://example.com',
              authKind: 'apiKey',
              models: [{ id: 'model-a', name: '模型 A' }],
            }}
            onSave={t.mock.fn()}
            onDismissed={t.mock.fn()}
          />
        </DialogStackContext.Provider>
      </ConfigProvider>
    )

    assert.ok(ui.getByLabelText('类型'))
    assert.ok(ui.getByLabelText('API 格式'))
    const secret = ui.getByPlaceholderText('留空则保持不变')
    assert.equal(secret.getAttribute('type'), 'password')

    fireEvent.mouseDown(ui.getByLabelText('身份验证方式'))
    fireEvent.click(await ui.findByText('Bearer 令牌'))
    assert.equal(ui.queryByPlaceholderText('留空则保持不变'), null)
    fireEvent.click(ui.getByRole('button', { name: '保存' }))
    await ui.findByText('请输入 Bearer 令牌。')
  })
})

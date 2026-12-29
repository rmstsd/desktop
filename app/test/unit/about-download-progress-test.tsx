import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import '../helpers/ui/setup'
import { render } from '@testing-library/react'
import { AboutDownloadProgress } from '../../src/ui/about/about'

describe('关于窗口的更新下载进度', () => {
  it('没有可用的文件大小时显示下载提示，不猜测百分比', () => {
    const ui = render(<AboutDownloadProgress progress={undefined} />)
    assert.match(ui.container.textContent, /正在下载更新/)
    assert.equal(ui.queryByRole('progressbar'), null)
    ui.rerender(
      <AboutDownloadProgress progress={{ receivedBytes: 1024, totalBytes: 0 }} />
    )
    assert.doesNotMatch(ui.container.textContent, /%|NaN|Infinity/)
  })

  it('按实际字节数显示进度，收到最后一个字节后等待安装准备完成', () => {
    const totalBytes = 4 * 1024 * 1024
    const view = (receivedBytes: number) => (
      <AboutDownloadProgress progress={{ receivedBytes, totalBytes }} />
    )
    const ui = render(view(0))
    assert.equal(ui.getByRole('progressbar').textContent, '0%')
    ui.rerender(view(totalBytes / 4))
    assert.equal(ui.getByRole('progressbar').textContent, '25%')
    assert.ok(ui.getByText('1 MiB / 4 MiB'))
    ui.rerender(view(totalBytes - 1))
    assert.equal(ui.getByRole('progressbar').textContent, '99%')
    ui.rerender(view(totalBytes))
    assert.equal(ui.getByRole('progressbar').textContent, '100%')
    assert.match(ui.container.textContent, /正在准备更新/)
  })
})

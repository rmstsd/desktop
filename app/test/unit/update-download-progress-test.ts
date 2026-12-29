import assert from 'node:assert/strict'
import { EventEmitter, once } from 'node:events'
import { mkdtemp, rm, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, it } from 'node:test'
import { trackUpdateDownload } from '../../src/main-process/update-download-progress'

const hash = '0123456789012345678901234567890123456789'
const name = 'GitHubDesktop-4.0.26-full.nupkg'
const manifest = `\uFEFF${hash} ${name} 100\r\n`

describe('Windows 更新包下载进度', () => {
  it('忽略旧包，按实际文件大小报告进度，下载完成后停止', async t => {
    const dir = await mkdtemp(join(tmpdir(), 'desktop-update-'))
    t.after(() => rm(dir, { recursive: true, force: true }))
    const file = join(dir, name)
    await writeFile(file, Buffer.alloc(100))
    await utimes(file, 1, 1)

    const signal = AbortSignal.timeout(5000)
    const events = new EventEmitter()
    const next = () => once(events, 'progress', { signal })
    const tracking = trackUpdateDownload(
      dir,
      async () => new Response(manifest),
      signal,
      progress => events.emit('progress', progress)
    )
    assert.deepEqual(await next(), [{ receivedBytes: 0, totalBytes: 100 }])
    await writeFile(file, Buffer.alloc(25))
    assert.deepEqual(await next(), [{ receivedBytes: 25, totalBytes: 100 }])
    await writeFile(file, Buffer.alloc(100))
    assert.deepEqual(await next(), [{ receivedBytes: 100, totalBytes: 100 }])
    await tracking
    assert.equal(signal.aborted, false)
  })

  it('清单不可用、包含路径或大小无效时不报告进度', async t => {
    const onProgress = t.mock.fn()
    for (const response of [
      new Response(manifest, { status: 404 }),
      new Response(`${hash} ../${name} 100`),
      new Response(`${hash} ${name} 0`),
      new Response(`${hash} ${name} 9007199254740992`),
      Response.error(),
    ]) {
      await trackUpdateDownload(
        tmpdir(),
        async () => response,
        AbortSignal.timeout(1000),
        onProgress
      )
    }
    assert.equal(onProgress.mock.callCount(), 0)
  })

  it('更新结束后忽略迟到的清单', async t => {
    const controller = new AbortController()
    const onProgress = t.mock.fn()
    const tracking = trackUpdateDownload(
      tmpdir(),
      async () => new Response(manifest),
      controller.signal,
      onProgress
    )
    controller.abort()
    await tracking
    assert.equal(onProgress.mock.callCount(), 0)
  })
})

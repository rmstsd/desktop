import assert from 'node:assert/strict'
import type { PathLike } from 'node:fs'
import fs from 'node:fs/promises'
import { describe, it, type TestContext } from 'node:test'
import {
  findShellOrDefault,
  resolveShellPreference,
} from '../../src/lib/shells'
import { Shell } from '../../src/lib/shells/win32'

function mockWindowsTerminal(t: TestContext, installed: boolean) {
  const access = fs.access
  t.mock.method(fs, 'access', async (path: PathLike, mode?: number) => {
    if (!String(path).endsWith('wt.exe')) {
      return access(path, mode)
    }
    if (!installed) {
      throw new Error('Windows Terminal not installed')
    }
  })
}

describe('Windows 终端设置', { skip: !__WIN32__ }, () => {
  it('默认使用 Windows 终端，保留已保存的选择', async t => {
    mockWindowsTerminal(t, true)
    assert.equal(await resolveShellPreference(null), Shell.WindowsTerminal)
    assert.equal(await resolveShellPreference(Shell.Cmd), Shell.Cmd)
    assert.equal(
      await resolveShellPreference(Shell.PowerShell),
      Shell.PowerShell
    )
  })

  it('未安装 Windows 终端时，设置和启动均回退到命令提示符', async t => {
    mockWindowsTerminal(t, false)
    assert.equal(await resolveShellPreference(null), Shell.Cmd)
    const terminal = await findShellOrDefault(Shell.WindowsTerminal)
    assert.equal(terminal.shell, Shell.Cmd)
  })
})

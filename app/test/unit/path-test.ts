import { describe, it } from 'node:test'
import assert from 'node:assert'
import {
  encodePathAsUrl,
  formatFileError,
  formatPath,
  resolveWithin,
} from '../../src/lib/path'
import { resolve, basename, join } from 'path'
import { promises } from 'fs'
import { tmpdir } from 'os'

const { rmdir, mkdtemp, symlink, unlink } = promises

describe('path', () => {
  it('展示和复制只替换路径分隔符，保留盘符、共享目录和末尾斜杠', () => {
    assert.equal(
      formatPath('C:\\工作区/demo\\a #1.ts'),
      'C:/工作区/demo/a #1.ts'
    )
    assert.equal(
      formatPath('\\\\server\\share\\repo\\'),
      '//server/share/repo/'
    )
    assert.equal(formatPath('../src/index.ts'), '../src/index.ts')
    assert.equal(formatPath(''), '')
  })

  it('文件系统错误只转换源和目标路径', () => {
    const error = Object.assign(
      new Error('rename C:\\dir\\file -> D:\\a$&\\file (\\n)'),
      { path: 'C:\\dir\\file', dest: 'D:\\a$&\\file' }
    )
    assert.equal(
      formatFileError(error),
      'rename C:/dir/file -> D:/a$&/file (\\n)'
    )
  })

  describe('encodePathAsUrl', () => {
    if (__WIN32__) {
      it('normalizes path separators on Windows', () => {
        const dirName =
          'C:/Users/shiftkey\\AppData\\Local\\GitHubDesktop\\app-1.0.4\\resources\\app'
        const uri = encodePathAsUrl(dirName, 'folder/file.html')
        assert.equal(
          uri.startsWith('file:///C:/Users/shiftkey/AppData/Local/'),
          true
        )
      })

      it('encodes spaces and hashes', () => {
        const dirName =
          'C:/Users/The Kong #2\\AppData\\Local\\GitHubDesktop\\app-1.0.4\\resources\\app'
        const uri = encodePathAsUrl(dirName, 'index.html')
        assert.equal(
          uri.startsWith('file:///C:/Users/The%20Kong%20%232/'),
          true
        )
      })
    }

    if (__DARWIN__ || __LINUX__) {
      it('encodes spaces and hashes', () => {
        const dirName =
          '/Users/The Kong #2/AppData/Local/GitHubDesktop/app-1.0.4/resources/app'
        const uri = encodePathAsUrl(dirName, 'index.html')
        assert(uri.startsWith('file:///Users/The%20Kong%20%232/'))
      })
    }
  })

  describe('resolveWithin', () => {
    const root = process.cwd()

    it('fails for paths outside of the root', async () => {
      assert((await resolveWithin(root, join('..'))) === null)
      assert((await resolveWithin(root, join('..', '..'))) === null)
    })

    it('succeeds for paths that traverse out, and then back into, the root', async () => {
      assert.equal(await resolveWithin(root, join('..', basename(root))), root)
    })

    it('fails for paths containing null bytes', async () => {
      assert((await resolveWithin(root, 'foo\0bar')) === null)
    })

    it('succeeds for absolute relative paths as long as they stay within the root', async () => {
      const parent = resolve(root, '..')
      assert.equal(await resolveWithin(parent, root), root)
    })

    if (!__WIN32__) {
      it('fails for paths that use a symlink to traverse outside of the root', async () => {
        const tempDir = await mkdtemp(join(tmpdir(), 'path-test'))
        const symlinkName = 'dangerzone'
        const symlinkPath = join(tempDir, symlinkName)

        try {
          await symlink(resolve(tempDir, '..', '..'), symlinkPath)
          assert((await resolveWithin(tempDir, symlinkName)) === null)
        } finally {
          await unlink(symlinkPath)
          await rmdir(tempDir)
        }
      })

      it('succeeds for paths that use a symlink to traverse outside of the root and then back again', async () => {
        const tempDir = await mkdtemp(join(tmpdir(), 'path-test'))
        const symlinkName = 'dangerzone'
        const symlinkPath = join(tempDir, symlinkName)

        try {
          await symlink(resolve(tempDir, '..', '..'), symlinkPath)
          const throughSymlinkPath = join(
            symlinkName,
            basename(resolve(tempDir, '..')),
            basename(tempDir)
          )
          assert.equal(
            await resolveWithin(tempDir, throughSymlinkPath),
            resolve(tempDir, throughSymlinkPath)
          )
        } finally {
          await unlink(symlinkPath)
          await rmdir(tempDir)
        }
      })
    }
  })
})

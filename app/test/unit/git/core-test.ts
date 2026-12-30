import { describe, it } from 'node:test'
import assert from 'node:assert'
import { GitError } from 'dugite'
import {
  getDescriptionForError,
  git,
  parseConfigLockFilePathFromError,
  IGitResult,
} from '../../../src/lib/git'
import { setupFixtureRepository } from '../../helpers/repositories'
import { join, resolve } from 'path'
import { cp } from 'fs/promises'

describe('git/core', () => {
  describe('Git 错误说明', () => {
    it('按平台提示登录菜单，并保留 SSH 身份验证和令牌说明', () => {
      const description = getDescriptionForError(
        GitError.HTTPSAuthenticationFailed,
        ''
      )
      const menuHint = __DARWIN__ ? 'GitHub Desktop > 设置' : '文件 > 选项'
      assert.ok(description?.includes(menuHint))
      assert.match(description, /ssh-agent/)
      assert.match(description, /个人访问令牌/)
    })

    it('保留 Git 输出中的配置项和值，解析失败时提供通用提示', () => {
      const stderr =
        "fatal: bad boolean config value 'maybe' for 'core.filemode'"
      assert.strictEqual(
        getDescriptionForError(GitError.BadConfigValue, stderr),
        'Git 配置项“core.filemode”不支持值“maybe”。'
      )
      assert.strictEqual(
        getDescriptionForError(GitError.BadConfigValue, ''),
        'Git 配置值不受支持。'
      )
    })

    it('对需要显示原始 Git 输出的错误不生成替代说明', () => {
      assert.strictEqual(
        getDescriptionForError(
          GitError.RemoteAlreadyExists,
          'fatal: remote origin already exists.'
        ),
        null
      )
    })
  })

  describe('error handling', () => {
    it('does not throw for errors that were expected', async t => {
      const testRepoPath = await setupFixtureRepository(t, 'test-repo')

      const args = ['rev-list', '--left-right', '--count', 'some-ref', '--']
      const result = await git(args, testRepoPath, 'test', {
        expectedErrors: new Set([GitError.BadRevision]),
      })
      assert.equal(result.gitError, GitError.BadRevision)
    })

    it('throws for errors that were not expected', async t => {
      const testRepoPath = await setupFixtureRepository(t, 'test-repo')

      const args = ['rev-list', '--left-right', '--count', 'some-ref', '--']
      await assert.rejects(
        git(args, testRepoPath, 'test', {
          expectedErrors: new Set([GitError.SSHKeyAuditUnverified]),
        })
      )
    })
  })

  describe('exit code handling', () => {
    it('does not throw for exit codes that were expected', async t => {
      const repoPath = await setupFixtureRepository(t, 'test-repo')
      const args = ['rev-list', '--left-right', '--count', 'some-ref', '--']
      const result = await git(args, repoPath, 'test', {
        successExitCodes: new Set([128]),
      })
      assert.equal(result.exitCode, 128)
    })

    it('throws for exit codes that were not expected', async t => {
      const repoPath = await setupFixtureRepository(t, 'test-repo')
      const args = ['rev-list', '--left-right', '--count', 'some-ref', '--']
      await assert.rejects(
        git(args, repoPath, 'test', { successExitCodes: new Set([2]) })
      )
    })
  })

  describe('config lock file error handling', () => {
    it('can parse lock file path from stderr', async t => {
      const repoPath = await setupFixtureRepository(t, 'test-repo')

      const configFilePath = join(repoPath, '.git', 'config')
      const configLockFilePath = `${configFilePath}.lock`

      await cp(configFilePath, configLockFilePath)

      const args = ['config', '--local', 'user.name', 'niik']
      const result = await git(args, repoPath, 'test', {
        expectedErrors: new Set([GitError.ConfigLockFileAlreadyExists]),
      })

      assert.equal(result.exitCode, 255)
      assert.equal(result.gitError, GitError.ConfigLockFileAlreadyExists)
      const parsedPath = parseConfigLockFilePathFromError(result)
      assert(parsedPath !== null)
      const absolutePath = resolve(result.path, parsedPath)
      assert.equal(absolutePath, configLockFilePath)
    })

    it('normalizes paths', () => {
      function createGitResult(stderr: string): IGitResult {
        return {
          exitCode: 255,
          gitError: GitError.ConfigLockFileAlreadyExists,
          path: __WIN32__ ? 'c:\\' : '/',
          gitErrorDescription: null,
          stderr,
          stdout: '',
        }
      }

      if (__WIN32__) {
        assert.equal(
          parseConfigLockFilePathFromError(
            createGitResult(
              'error: could not lock config file C:/Users/markus/.gitconfig: File exists'
            )
          ),
          'C:\\Users\\markus\\.gitconfig.lock'
        )

        assert.equal(
          parseConfigLockFilePathFromError(
            createGitResult(
              'error: could not lock config file C:\\Users\\markus\\.gitconfig: File exists'
            )
          ),
          'C:\\Users\\markus\\.gitconfig.lock'
        )
      } else {
        assert.equal(
          parseConfigLockFilePathFromError(
            createGitResult(
              'error: could not lock config file /Users/markus/.gitconfig: File exists'
            )
          ),
          '/Users/markus/.gitconfig.lock'
        )
      }
    })
  })
})

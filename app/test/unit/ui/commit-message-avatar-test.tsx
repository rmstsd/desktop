import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import * as React from 'react'
import { render, screen, fireEvent, waitFor } from '../../helpers/ui/render'
import { CommitMessageAvatar } from '../../../src/ui/changes/commit-message-avatar'
import { Repository } from '../../../src/models/repository'
import { setupEmptyRepository } from '../../helpers/repositories'
import { git } from '../../../src/lib/git'

const account = { login: 'alice', endpoint: 'https://api.github.com' }
const EditIdentityLabel = '编辑账户的提交身份'

function props(): React.ComponentProps<typeof CommitMessageAvatar> {
  return {
    repository: new Repository('/tmp/avatar-test', 1, null, false),
    user: {
      name: 'Alice',
      email: 'custom@example.com',
      endpoint: account.endpoint,
      avatarURL: undefined,
    },
    email: 'custom@example.com',
    warningType: 'none',
    branch: 'main',
    isEnterpriseAccount: false,
    accountEmails: ['1+alice@users.noreply.github.com'],
    preferredAccountEmail: '1+alice@users.noreply.github.com',
    onUpdateEmail: () => {},
    onOpenRepositorySettings: () => {},
    onOpenGitSettings: () => {},
    accounts: [],
    managedAccount: account,
    managedAccountSignedOut: false,
  }
}

describe('managed commit author popover', () => {
  it('switches from local Git settings to account preferences without using the old config location', async t => {
    const repository = await setupEmptyRepository(t)
    await git(
      ['config', '--local', 'user.email', 'local@example.com'],
      repository.path,
      'setLocalEmail'
    )
    let opened = ''
    const initial = {
      ...props(),
      repository,
      onOpenGitSettings: () => {
        opened = 'preferences'
      },
      onOpenRepositorySettings: () => {
        opened = 'repository'
      },
    }
    const view = render(
      <CommitMessageAvatar {...initial} managedAccount={undefined} />
    )
    fireEvent.click(screen.getByRole('button', { name: '查看提交作者信息' }))
    await waitFor(() =>
      assert.ok(screen.getByText(/修改此仓库的本地 Git 配置/))
    )
    view.rerender(<CommitMessageAvatar {...initial} />)
    fireEvent.click(screen.getByRole('button', { name: EditIdentityLabel }))
    assert.equal(opened, 'preferences')
  })

  it('describes the account identity and opens its preferences instead of Git config', () => {
    let opened = false
    render(
      <CommitMessageAvatar
        {...props()}
        onOpenGitSettings={() => {
          opened = true
        }}
      />
    )
    fireEvent.click(screen.getByRole('button', { name: '查看提交作者信息' }))
    assert.ok(screen.getByText(/此仓库关联的账户是 GitHub\.com 上的 @alice/))
    assert.ok(screen.getByText(/关联此账户的其他仓库/))
    assert.equal(screen.queryByText(/本地 Git 配置/), null)
    assert.equal(screen.queryByRole('button', { name: '仓库设置' }), null)
    fireEvent.click(screen.getByRole('button', { name: EditIdentityLabel }))
    assert.equal(opened, true)
  })

  it('keeps misattribution warnings and updates the managed identity', () => {
    let email = ''
    render(
      <CommitMessageAvatar
        {...props()}
        warningType="misattribution"
        onUpdateEmail={value => {
          email = value
        }}
      />
    )
    fireEvent.click(
      screen.getByRole('button', {
        name: '提交可能无法正确关联到你的账户。查看警告。',
      })
    )
    assert.ok(screen.getByText(/此账户提交身份中的邮箱/))
    assert.ok(screen.getByText(/关联此账户的其他仓库/))
    assert.equal(screen.queryByText(/全局 Git 配置/), null)
    assert.equal(screen.queryByText(/为此仓库单独设置邮箱/), null)
    fireEvent.click(screen.getByRole('button', { name: '更新邮箱' }))
    assert.equal(email, '1+alice@users.noreply.github.com')
  })

  it('explains that attribution is unknown after sign-out without offering stale email choices', () => {
    render(
      <CommitMessageAvatar
        {...props()}
        accountEmails={[]}
        preferredAccountEmail=""
        managedAccountSignedOut={true}
      />
    )
    fireEvent.click(screen.getByRole('button', { name: '查看提交作者信息' }))
    assert.ok(screen.getByText(/请登录以确认此邮箱/))
    assert.ok(screen.getByText(/仍会使用已保存的提交身份/))
    assert.equal(screen.queryByRole('button', { name: /账户邮箱/ }), null)
  })

  it('drops an email selection that belongs to the previously assigned account', () => {
    let email = ''
    const initial = {
      ...props(),
      warningType: 'misattribution' as const,
      accountEmails: ['alice@example.com', 'other-alice@example.com'],
      preferredAccountEmail: 'alice@example.com',
      onUpdateEmail: (value: string) => {
        email = value
      },
    }
    const view = render(<CommitMessageAvatar {...initial} />)
    fireEvent.click(
      screen.getByRole('button', {
        name: '提交可能无法正确关联到你的账户。查看警告。',
      })
    )
    fireEvent.click(screen.getByRole('button', { name: /账户邮箱/ }))
    fireEvent.click(
      screen.getByRole('option', { name: 'other-alice@example.com' })
    )
    view.rerender(
      <CommitMessageAvatar
        {...initial}
        managedAccount={{ ...account, login: 'bob' }}
        accountEmails={['bob@example.com']}
        preferredAccountEmail="bob@example.com"
      />
    )
    fireEvent.click(screen.getByRole('button', { name: '更新邮箱' }))
    assert.equal(email, 'bob@example.com')
  })
})

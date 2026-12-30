import assert from 'node:assert/strict'
import { describe, it, type TestContext } from 'node:test'
import type { ReactElement } from 'react'
import '../helpers/ui/setup'
import { fireEvent, render, waitFor } from '@testing-library/react'
import { gitHubRepoFixture } from '../helpers/github-repo-builder'
import { createMockDispatcher } from '../helpers/mock-dispatcher'
import { Account } from '../../src/models/account'
import { PullRequest, PullRequestRef } from '../../src/models/pull-request'
import { Repository } from '../../src/models/repository'
import { PullRequestComment } from '../../src/ui/notifications/pull-request-comment'
import { SnapshotCard } from '../../src/ui/preferences/snapshot-card'
import { TestTokenExpirationDialog } from '../../src/ui/preferences/test-token-expiration-dialog'
import { DialogStackContext } from '../../src/ui/window/modal-host'

const date = new Date(2026, 11, 30, 14, 48, 59)
const account = new Account(
  'owner',
  'https://api.github.com',
  '',
  [],
  'https://avatars.githubusercontent.com/u/1',
  1,
  'Owner'
)

function showDialog(t: TestContext, dialog: ReactElement) {
  const getStyle = window.getComputedStyle.bind(window)
  t.mock.method(globalThis, 'getComputedStyle', (element: Element) =>
    getStyle(element)
  )
  return render(
    <DialogStackContext.Provider value={{ isTopMost: true }}>
      {dialog}
    </DialogStackContext.Provider>
  )
}

describe('账户和通知中的本地时间', () => {
  it('Copilot 用量显示下次重置时间，过期后保留每月重置提示', t => {
    t.mock.method(Date, 'now', () => date.getTime() - 1000)
    const snapshot = {
      tokenBasedBilling: true,
      isUnlimitedEntitlement: false,
      entitlementRequests: 100,
      usedRequests: 25,
      usageAllowedWithExhaustedQuota: false,
      remainingPercentage: 75,
      overage: 0,
      overageAllowedWithExhaustedQuota: false,
    }
    const card = (resetDate: string) => (
      <SnapshotCard
        account={account}
        snapshots={
          new Map([['premium_interactions', { ...snapshot, resetDate }]])
        }
      />
    )
    const ui = render(card(date.toISOString()))
    assert.ok(ui.getByText('（2026-12-30 14:48 重置）'))
    ui.rerender(card(new Date(0).toISOString()))
    assert.ok(ui.getByText('（每月重置）'))
  })

  it('当前与原始过期时间均显示到分钟', async t => {
    // rc-select 的一次性消息端口需要显式关闭，才能让 Node 测试退出。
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
    const originalExpiresAt = new Date(2027, 0, 1, 0, 5).getTime()
    const setExpiration = t.mock.fn(
      async (_account: Account, expiresAt: number | undefined) => ({
        expiresAt,
        originalExpiresAt,
        isRefreshable: true,
        isOverridden: true,
      })
    )
    const ui = showDialog(
      t,
      <TestTokenExpirationDialog
        accounts={[account]}
        dispatcher={createMockDispatcher({
          getAccountTokenExpirationForTesting: async () => ({
            expiresAt: date.getTime(),
            originalExpiresAt,
            isRefreshable: true,
            isOverridden: true,
          }),
          setAccountTokenExpirationForTesting: setExpiration,
        })}
        onDismissed={t.mock.fn()}
      />
    )
    assert.ok(
      await ui.findByText('当前本地过期时间：2026-12-30 14:48（已覆盖）')
    )
    assert.ok(ui.getByText('原始过期时间：2027-01-01 00:05'))
    assert.ok(ui.getByDisplayValue('2026-12-30 14:48'))
    fireEvent.click(ui.getByRole('button', { name: '应用过期时间' }))
    await waitFor(() => assert.equal(setExpiration.mock.callCount(), 1))
    assert.equal(setExpiration.mock.calls[0].arguments[1], date.getTime())
  })

  it('拉取请求通知中的评论时间仍可打开原始评论', t => {
    const repo = gitHubRepoFixture({ owner: 'owner', name: 'repo' })
    const ref = new PullRequestRef('main', '123', repo)
    const pr = new PullRequest(date, '示例', 1, ref, ref, 'owner', false, '')
    const url = 'https://github.com/owner/repo/pull/1#issuecomment-1'
    const ui = showDialog(
      t,
      <PullRequestComment
        dispatcher={createMockDispatcher({})}
        repository={new Repository('/repo', 1, repo, false)}
        pullRequest={pr}
        comment={{
          id: 1,
          user: {
            id: account.id,
            login: account.login,
            type: 'User',
            html_url: url,
            avatar_url: account.avatarURL,
          },
          html_url: url,
          body: '',
          created_at: date.toISOString(),
        }}
        underlineLinks={false}
        shouldCheckoutBranch={false}
        shouldChangeRepository={false}
        onSubmit={t.mock.fn()}
        onDismissed={t.mock.fn()}
        accounts={[]}
      />
    )
    const link = ui.getByRole('link', { name: '2026-12-30 14:48' })
    assert.equal(link.getAttribute('href'), url)
  })
})

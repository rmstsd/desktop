import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import '../helpers/ui/setup'
import { render } from '@testing-library/react'
import { formatDate } from '../../src/lib/format-date'
import { getReleaseSummary } from '../../src/lib/release-notes'
import { Branch, BranchType } from '../../src/models/branch'
import { BranchListItem } from '../../src/ui/branches/branch-list-item'
import { getPullRequestSubtitle } from '../../src/ui/branches/pull-request-list-item'
import { ReleaseNotes } from '../../src/ui/release-notes/release-notes-dialog'
import { DialogStackContext } from '../../src/ui/window/modal-host'

const date = new Date(2026, 11, 30, 14, 48, 59)

describe('本地日期时间', () => {
  it('使用 24 小时制，补齐月、日、时、分并省略秒', () => {
    assert.equal(formatDate(date), '2026-12-30 14:48')
    assert.equal(formatDate(new Date(2027, 0, 2, 0, 5)), '2027-01-02 00:05')
    assert.equal(formatDate(new Date(NaN)), '—')
  })

  it('分支和拉取请求使用相同的时间格式', () => {
    const branch = new Branch(
      'main',
      null,
      { sha: 'abc' },
      BranchType.Local,
      'refs/heads/main'
    )
    const ui = render(
      <BranchListItem
        branch={branch}
        isCurrentBranch={true}
        authorDate={date}
        matches={{ title: [], subtitle: [] }}
      />
    )
    assert.ok(ui.getByText('2026-12-30 14:48'))
    assert.equal(
      getPullRequestSubtitle(42, 'alice', date, true),
      '#42 · alice 于 2026-12-30 14:48 创建 · 草稿'
    )
  })

  it('发行说明中的单个时间和起止时间都转换为本地时间', t => {
    t.mock.method(globalThis, 'getComputedStyle', (element: Element) =>
      window.getComputedStyle(element)
    )
    const release = (version: string, published: Date) =>
      getReleaseSummary({
        version,
        name: '',
        notes: [],
        pub_date: published.toISOString(),
      })
    const view = (...releases: ReturnType<typeof release>[]) => (
      <DialogStackContext.Provider value={{ isTopMost: true }}>
        <ReleaseNotes
          newReleases={releases}
          underlineLinks={false}
          onDismissed={t.mock.fn()}
        />
      </DialogStackContext.Provider>
    )
    const latest = release('2.0.0', date)
    const ui = render(view(latest))
    assert.ok(ui.getByText('2026-12-30 14:48'))
    ui.rerender(view(latest, release('1.0.0', new Date(2026, 0, 2, 8, 3))))
    assert.ok(ui.getByText('2026-01-02 08:03 至 2026-12-30 14:48'))
  })
})

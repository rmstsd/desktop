import assert from 'node:assert'
import { afterEach, beforeEach, describe, it } from 'node:test'
import { Disposable } from 'event-kit'

import { APICheckConclusion, APICheckStatus } from '../../../src/lib/api'
import { ICombinedRefCheck } from '../../../src/lib/ci-checks/ci-checks'
import { GitHubRepository } from '../../../src/models/github-repository'
import { Owner } from '../../../src/models/owner'
import { Repository } from '../../../src/models/repository'
import { CIStatus } from '../../../src/ui/branches/ci-status'
import { getCombinedStatusSummary } from '../../../src/ui/check-runs/ci-check-run-popover'
import { Dispatcher } from '../../../src/ui/dispatcher'
import { fireEvent, render, screen } from '../../helpers/ui/render'
import {
  advanceTimersBy,
  enableTestTimers,
  resetTestTimers,
} from '../../helpers/ui/timers'

const repository = new GitHubRepository(
  'desktop',
  new Owner('desktop', 'https://api.github.com', 1),
  1
)
const localRepository = new Repository('desktop', 1, repository, false)

function renderStatus(check: ICombinedRefCheck | null) {
  const dispatcher: Pick<
    Dispatcher,
    'tryGetCommitStatus' | 'subscribeToCommitStatus'
  > = {
    tryGetCommitStatus: () => check,
    subscribeToCommitStatus: () => new Disposable(),
  }

  return render(
    <CIStatus
      dispatcher={dispatcher as Dispatcher}
      repository={repository}
      localRepository={localRepository}
      commitRef="refs/pull/467/head"
    />
  )
}

describe('CIStatus', () => {
  beforeEach(() => enableTestTimers(['setTimeout']))
  afterEach(() => resetTestTimers())

  it('groups checks and job steps using the same labels as the status icon', () => {
    const checks = [
      { conclusion: APICheckConclusion.Success },
      { conclusion: APICheckConclusion.Failure },
      { conclusion: APICheckConclusion.Success },
      { conclusion: null },
    ]
    assert.strictEqual(
      getCombinedStatusSummary(checks),
      '2 项检查通过，1 项检查失败，1 项检查进行中'
    )
    assert.strictEqual(
      getCombinedStatusSummary(checks, 'step'),
      '2 个步骤通过，1 个步骤失败，1 个步骤进行中'
    )
  })

  const cases: ReadonlyArray<readonly [APICheckConclusion | null, string]> = [
    [APICheckConclusion.Success, '通过'],
    [APICheckConclusion.Failure, '失败'],
    [APICheckConclusion.Neutral, '中性'],
    [APICheckConclusion.Canceled, '已取消'],
    [APICheckConclusion.TimedOut, '已超时'],
    [APICheckConclusion.ActionRequired, '需要处理'],
    [APICheckConclusion.Skipped, '已跳过'],
    [APICheckConclusion.Stale, '已过期'],
    [null, '进行中'],
  ]

  for (const [conclusion, description] of cases) {
    it(`labels the icon and shows a tooltip for ${description}`, () => {
      const status =
        conclusion === null
          ? APICheckStatus.InProgress
          : APICheckStatus.Completed
      const view = renderStatus({
        status,
        conclusion,
        checks: [
          {
            id: 1,
            name: 'Build',
            description,
            status,
            conclusion,
            appName: 'GitHub Actions',
            htmlUrl: null,
            checkSuiteId: null,
          },
        ],
      })
      const icon = view.container.querySelector('svg.ci-status')
      assert.ok(icon)
      assert.strictEqual(
        icon.getAttribute('aria-label'),
        `检查状态 · ${description}`
      )
      assert.strictEqual(icon.getAttribute('aria-hidden'), null)
      assert.strictEqual(icon.getAttribute('tabindex'), '-1')

      fireEvent.pointerMove(document.body, { pointerType: 'mouse' })
      fireEvent.pointerEnter(icon, {
        pointerType: 'mouse',
        clientX: 20,
        clientY: 20,
      })
      fireEvent.mouseEnter(icon, { clientX: 20, clientY: 20 })
      advanceTimersBy(400)

      const tooltip = screen.getByRole('tooltip', { hidden: true })
      assert.strictEqual(tooltip.textContent, `检查状态 · ${description}`)
      assert.notStrictEqual(tooltip.style.visibility, 'hidden')
      assert.strictEqual(icon.getAttribute('aria-describedby'), null)
    })
  }

  it('renders nothing when status is unavailable or there are no checks', () => {
    assert.strictEqual(renderStatus(null).container.childElementCount, 0)
    assert.strictEqual(
      renderStatus({
        status: APICheckStatus.Completed,
        conclusion: APICheckConclusion.Success,
        checks: [],
      }).container.childElementCount,
      0
    )
  })

  it('clears the old status and resubscribes when the account assignment changes', () => {
    const check: ICombinedRefCheck = {
      status: APICheckStatus.Completed,
      conclusion: APICheckConclusion.Success,
      checks: [
        {
          id: 1,
          name: 'Build',
          description: '',
          status: APICheckStatus.Completed,
          conclusion: APICheckConclusion.Success,
          appName: '',
          htmlUrl: null,
          checkSuiteId: null,
        },
      ],
    }
    const assignedRepository = new Repository(
      'desktop',
      1,
      repository,
      false,
      null,
      {},
      false,
      undefined,
      undefined,
      'second'
    )
    const subscriptions: Repository[] = []
    let disposed = 0
    const updates: (ICombinedRefCheck | null)[] = []
    const dispatcher: Pick<
      Dispatcher,
      'tryGetCommitStatus' | 'subscribeToCommitStatus'
    > = {
      tryGetCommitStatus: (_githubRepository, local) =>
        local === localRepository ? check : null,
      subscribeToCommitStatus: (_githubRepository, local) => {
        subscriptions.push(local)
        return new Disposable(() => disposed++)
      },
    }
    const view = render(
      <CIStatus
        dispatcher={dispatcher as Dispatcher}
        repository={repository}
        localRepository={localRepository}
        commitRef="refs/pull/467/head"
        onCheckChange={status => updates.push(status)}
      />
    )
    assert.ok(view.container.querySelector('.ci-status'))

    view.rerender(
      <CIStatus
        dispatcher={dispatcher as Dispatcher}
        repository={repository}
        localRepository={assignedRepository}
        commitRef="refs/pull/467/head"
        onCheckChange={status => updates.push(status)}
      />
    )
    assert.strictEqual(view.container.childElementCount, 0)
    assert.deepStrictEqual(subscriptions, [localRepository, assignedRepository])
    assert.strictEqual(disposed, 1)
    assert.deepStrictEqual(updates, [check, null])
  })
})

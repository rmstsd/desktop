import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { getCommitReorderTarget } from '../../src/lib/commit-reorder'

describe('getCommitReorderTarget', () => {
  const history = ['e', 'd', 'c', 'b', 'a']

  it('targets the newest or oldest gap in reverse chronological order', () => {
    const selected = [{ sha: 'c' }]
    assert.deepEqual(getCommitReorderTarget(history, selected, 0), {
      baseCommitSHA: null,
      lastRetainedCommitRef: 'c^',
    })
    assert.deepEqual(
      getCommitReorderTarget(history, selected, history.length),
      {
        baseCommitSHA: 'a',
        lastRetainedCommitRef: null,
      }
    )
  })

  it('uses the oldest affected commit to bound the replay', () => {
    assert.deepEqual(getCommitReorderTarget(history, [{ sha: 'e' }], 3), {
      baseCommitSHA: 'c',
      lastRetainedCommitRef: 'c^',
    })
    assert.deepEqual(getCommitReorderTarget(history, [{ sha: 'a' }], 2), {
      baseCommitSHA: 'd',
      lastRetainedCommitRef: null,
    })
  })

  it('rejects either edge of a single selected row', () => {
    const selected = [{ sha: 'c' }]
    assert.equal(getCommitReorderTarget(history, selected, 2), null)
    assert.equal(getCommitReorderTarget(history, selected, 3), null)
  })

  it('ignores unchanged gaps across rows 9 and 10 in any selection order', () => {
    const rows = Array.from({ length: 12 }, (_, i) => String(i))
    const selected = [{ sha: '10' }, { sha: '8' }, { sha: '9' }]
    for (const gap of [8, 9, 10, 11]) {
      assert.equal(getCommitReorderTarget(rows, selected, gap), null)
    }
    assert.deepEqual(getCommitReorderTarget(rows, selected, 7), {
      baseCommitSHA: '6',
      lastRetainedCommitRef: '10^',
    })
  })

  it('skips selected rows above the gap for disjoint selections', () => {
    const selected = [{ sha: 'a' }, { sha: 'd' }, { sha: 'c' }]
    for (const gap of [1, 2, 3]) {
      assert.deepEqual(getCommitReorderTarget(history, selected, gap), {
        baseCommitSHA: 'e',
        lastRetainedCommitRef: null,
      })
    }
  })

  it('moves a disjoint selection to the top without a stationary base', () => {
    const selected = [{ sha: 'e' }, { sha: 'c' }]
    assert.deepEqual(getCommitReorderTarget(history, selected, 1), {
      baseCommitSHA: null,
      lastRetainedCommitRef: 'c^',
    })
  })

  it('rejects empty, duplicate or stale selections and out-of-range gaps', () => {
    const selected = [{ sha: 'c' }]
    assert.equal(getCommitReorderTarget([], selected, 0), null)
    assert.equal(getCommitReorderTarget(history, [], 0), null)
    for (const sha of ['c', 'missing']) {
      assert.equal(
        getCommitReorderTarget(history, [...selected, { sha }], 0),
        null
      )
    }
    for (const gap of [-1, 0.5, history.length + 1]) {
      assert.equal(getCommitReorderTarget(history, selected, gap), null)
    }
  })
})

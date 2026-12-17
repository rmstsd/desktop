import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import * as React from 'react'
import {
  CommitGraph,
  layoutCommitGraph,
} from '../../../src/ui/history/commit-graph'
import { render } from '../../helpers/ui/render'

function layout(
  history: Record<string, string[]>,
  mainTip?: string,
  isComparison = false
) {
  const lookup = new Map(
    Object.entries(history).map(([sha, parentSHAs]) => [sha, { parentSHAs }])
  )
  return layoutCommitGraph(Object.keys(history), lookup, mainTip, isComparison)
}

describe('Commit graph', () => {
  it('keeps the first parent straight through interleaved commits and joins at the fork', async () => {
    const { rows, laneCount } = layout({
      merge: ['main', 'topic'],
      topic: ['earlier'],
      main: ['base'],
      earlier: ['base'],
      base: [],
    })
    assert.equal(laneCount, 2)
    assert.deepEqual(
      rows.map(row => row.lane),
      [0, 1, 0, 1, 0]
    )
    assert.deepEqual(rows[0].outgoing, [0, 1])
    assert.deepEqual(rows[1].passing, [0])
    assert.deepEqual(rows[2].passing, [1])
    assert.deepEqual(rows[4].incoming, [0, 1])
    assert.deepEqual(rows[4].outgoing, [])
  })

  it('keeps the default branch on the left when another branch is newer', async () => {
    const { rows } = layout(
      { topic: ['base'], main: ['base'], base: [] },
      'main'
    )
    assert.deepEqual(
      rows.map(row => row.lane),
      [1, 0, 0]
    )
    assert.deepEqual(rows[0].incoming, [])
    assert.deepEqual(rows[1].incoming, [])
    assert.deepEqual(rows[2].incoming, [0, 1])
  })

  it('reuses lanes after an octopus merge and never connects unrelated roots', async () => {
    const { rows, laneCount } = layout({
      merge: ['main', 'one', 'two'],
      one: ['base'],
      two: ['base'],
      main: ['base'],
      base: ['a', 'b'],
      a: [],
      b: [],
    })
    assert.equal(laneCount, 3)
    assert.deepEqual(rows[4].incoming, [0, 1, 2])
    assert.deepEqual(rows[4].outgoing, [0, 1])
    assert.deepEqual(rows[5].outgoing, [])
    assert.deepEqual(rows[6].incoming, [1])
  })

  it('routes a merge into an existing lane for a pending second parent', async () => {
    const { rows, laneCount } = layout({
      merge: ['main', 'topic'],
      topic: ['feature', 'main'],
      main: [],
      feature: [],
    })
    assert.equal(laneCount, 2)
    assert.deepEqual(rows[1].outgoing, [1, 0])
    assert.deepEqual(rows[2].incoming, [0])
  })

  it('continues to the next history page but stops at comparison boundaries', async () => {
    const page = { merge: ['main', 'topic'], topic: ['base'] }
    const paged = layout(page)
    const complete = layout({ ...page, main: ['base'], base: [] })
    assert.deepEqual(paged.rows, complete.rows.slice(0, 2))
    const comparison = layout(page, undefined, true)
    assert.equal(comparison.laneCount, 1)
    assert.deepEqual(comparison.rows[1].outgoing, [])
  })

  it('renders one node per commit and aligns the side lane across row boundaries', async () => {
    const { rows, laneCount } = layout({
      main: ['base'],
      topic: ['base'],
      base: [],
    })
    const view = render(
      <>
        {rows.map((row, i) => (
          <CommitGraph key={i} row={row} laneCount={laneCount} height={50} />
        ))}
      </>
    )
    const nodes = view.container.querySelectorAll('circle')
    assert.equal(nodes.length, 3)
    assert.notEqual(
      nodes[0].getAttribute('fill'),
      nodes[1].getAttribute('fill')
    )
    const side = nodes[1].getAttribute('cx')
    const graphs = view.container.querySelectorAll('svg')
    assert.ok(graphs[1].querySelector(`line[x2="${side}"][y2="50"]`))
    assert.ok(graphs[2].querySelector(`line[x2="${side}"][y2="0"]`))
  })
})

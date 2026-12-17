import * as React from 'react'
import { Commit } from '../../models/commit'

interface ICommitGraphRow {
  readonly lane: number
  readonly incoming: ReadonlyArray<number>
  readonly outgoing: ReadonlyArray<number>
  readonly passing: ReadonlyArray<number>
}

/**
 * Walk from children to parents. A lane stays open until we reach the
 * exact parent SHA, even if another branch also points to that parent.
 * This puts the junction at the common ancestor, not at either child.
 */
export function layoutCommitGraph(
  shas: ReadonlyArray<string>,
  lookup: ReadonlyMap<string, Pick<Commit, 'parentSHAs'>>,
  mainTip?: string,
  isComparison = false
) {
  const lanes = new Array<string | undefined>()
  // A comparison is a closed range. In paged history a missing parent
  // can still be loaded on the next page.
  const range = isComparison ? new Set(shas) : undefined
  let reserveMain = mainTip !== undefined && shas.includes(mainTip)
  let laneCount = 0

  function freeLane() {
    let lane = reserveMain ? 1 : 0
    while (lanes[lane] !== undefined) {
      lane++
    }
    return lane
  }

  const rows = shas.map(sha => {
    const incoming = new Array<number>()
    const passing = new Array<number>()
    lanes.forEach((target, index) => {
      if (target === sha) {
        incoming.push(index)
        lanes[index] = undefined
      } else if (target !== undefined) {
        passing.push(index)
      }
    })

    const lane = sha === mainTip ? 0 : incoming[0] ?? freeLane()
    if (sha === mainTip) {
      reserveMain = false
    }

    const outgoing = new Array<number>()
    const parents = lookup.get(sha)?.parentSHAs ?? []
    for (const parent of parents) {
      if (range !== undefined && !range.has(parent)) {
        continue
      }
      // Continue the first parent in place and fan out additional parents.
      const existing = lanes.indexOf(parent)
      const next =
        outgoing.length === 0 ? lane : existing >= 0 ? existing : freeLane()
      lanes[next] = parent
      outgoing.push(next)
    }
    laneCount = Math.max(laneCount, lane + 1, lanes.length)
    return { lane, incoming, outgoing, passing }
  })

  return { rows, laneCount }
}

const sideColors = ['#f45b76', '#17a183', '#9761d8', '#db8821', '#289dbd']

function laneColor(lane: number) {
  return lane === 0
    ? 'var(--commit-graph-main)'
    : sideColors[(lane - 1) % sideColors.length]
}

interface ICommitGraphProps {
  readonly row: ICommitGraphRow
  readonly laneCount: number
  readonly height: number
}

/** Each virtualized row draws its own slice of the graph. */
export function CommitGraph({ row, laneCount, height }: ICommitGraphProps) {
  const x = (lane: number) => `${((lane + 0.5) / laneCount) * 100}%`
  const center = x(row.lane)
  const middle = height / 2

  // Keep the last part vertical so adjacent rows meet without a seam.
  function connector(lane: number, edge: number) {
    const position = x(lane)
    const bend = edge === 0 ? middle - 16 : middle + 16
    return (
      <g key={lane} stroke={laneColor(lane)}>
        {lane !== row.lane && (
          <line
            x1={center}
            y1={middle}
            x2={position}
            y2={bend}
            strokeLinecap="round"
          />
        )}
        <line
          x1={position}
          y1={lane === row.lane ? middle : bend}
          x2={position}
          y2={edge}
        />
      </g>
    )
  }

  return (
    <svg
      className="commit-graph"
      role="presentation"
      width={laneCount * 20}
      height={height}
    >
      {row.passing.map(lane => (
        <line
          key={lane}
          x1={x(lane)}
          x2={x(lane)}
          y2={height}
          stroke={laneColor(lane)}
        />
      ))}
      {row.incoming.map(lane => connector(lane, 0))}
      {row.outgoing.map(lane => connector(lane, height))}
      <circle cx={center} cy={middle} r={6.5} fill={laneColor(row.lane)} />
    </svg>
  )
}

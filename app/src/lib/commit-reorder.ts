import type { Commit } from '../models/commit'

/** Resolve an insertion gap in newest-first history, skipping unchanged moves. */
export function getCommitReorderTarget(
  commitSHAs: ReadonlyArray<string>,
  commits: ReadonlyArray<Pick<Commit, 'sha'>>,
  row: number,
  indexBySHA: ReadonlyMap<string, number> = new Map(
    commitSHAs.map((sha, index) => [sha, index])
  )
) {
  if (
    !Number.isInteger(row) ||
    row < 0 ||
    row > commitSHAs.length ||
    commits.length === 0
  ) {
    return null
  }

  const moving = new Set<number>()
  let first = commitSHAs.length
  let last = -1
  for (const { sha } of commits) {
    const index = indexBySHA.get(sha)
    if (index === undefined || commitSHAs[index] !== sha || moving.has(index)) {
      return null
    }
    moving.add(index)
    first = Math.min(first, index)
    last = Math.max(last, index)
  }

  // All gaps inside or immediately beside a contiguous block keep it in place.
  if (last - first + 1 === moving.size && row >= first && row <= last + 1) {
    return null
  }

  // Git needs a stationary commit above the gap, even for a disjoint selection.
  let base = row - 1
  while (moving.has(base)) {
    base--
  }

  const oldest = Math.max(last, base)
  return {
    baseCommitSHA: base < 0 ? null : commitSHAs[base],
    lastRetainedCommitRef:
      oldest === commitSHAs.length - 1 ? null : `${commitSHAs[oldest]}^`,
  }
}

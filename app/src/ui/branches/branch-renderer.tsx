import * as React from 'react'

import { Branch } from '../../models/branch'

import { IBranchListItem } from './group-branches'
import { BranchListItem } from './branch-list-item'
import { IMatches } from '../../lib/fuzzy-find'
import { formatDate } from '../../lib/format-date'

export function renderDefaultBranch(
  item: IBranchListItem,
  matches: IMatches,
  currentBranch: Branch | null,
  authorDate: Date | undefined,
  onDropOntoBranch?: (branch: Branch) => void,
  onDropOntoCurrentBranch?: () => void,
  isContextMenuOpen: boolean = false
): React.JSX.Element {
  const branch = item.branch
  return (
    <BranchListItem
      branch={branch}
      isCurrentBranch={branch.ref === currentBranch?.ref}
      authorDate={authorDate}
      matches={matches}
      isContextMenuOpen={isContextMenuOpen}
      onDropOntoBranch={onDropOntoBranch}
      onDropOntoCurrentBranch={onDropOntoCurrentBranch}
    />
  )
}

export function getDefaultAriaLabelForBranch(
  item: IBranchListItem,
  authorDate: Date | undefined
): string {
  const branch = item.branch

  if (!authorDate) {
    return branch.name
  }

  return `${branch.name} ${formatDate(authorDate)}`
}

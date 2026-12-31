import { Tooltip } from 'antd'
import * as React from 'react'
import {
  WorktreeEntry,
  getWorktreeDescription,
  getWorktreeDisplayName,
} from '../../models/worktree'
import { formatPath } from '../../lib/path'
import { IMatches } from '../../lib/fuzzy-find'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'
import { HighlightText } from '../lib/highlight-text'
import classNames from 'classnames'

import { enableAccessibleListToolTips } from '../../lib/feature-flag'

interface IWorktreeListItemProps {
  readonly worktree: WorktreeEntry
  readonly isCurrentWorktree: boolean
  readonly matches: IMatches
}

/**
 * Renders the tooltip content for a worktree list item.
 *
 * Shows the full worktree name (including a missing indicator when prunable),
 * the full path on disk, and the branch name or full HEAD commit SHA when
 * detached.
 */
export function renderWorktreeListItemTooltip(
  worktree: WorktreeEntry
): React.JSX.Element {
  return (
    <div className="worktree-list-item-tooltip list-item-tooltip">
      <div className="worktree-tooltip-name">
        <div className="label worktree-tooltip-name-label">名称： </div>
        <div className="value worktree-tooltip-name-value">
          {getWorktreeDisplayName(worktree)}
          {worktree.isPrunable && '（缺失）'}
        </div>
      </div>
      <div className="worktree-tooltip-path">
        <div className="label worktree-tooltip-path-label">路径： </div>
        <div className="value worktree-tooltip-path-value">
          {formatPath(worktree.path)}
        </div>
      </div>
      {(worktree.branch || worktree.head) && (
        <div className="worktree-tooltip-ref">
          <div className="label worktree-tooltip-ref-label">
            {worktree.branch ? '分支： ' : '提交： '}
          </div>
          <div className="value worktree-tooltip-ref-value">
            {worktree.branch ? getWorktreeDescription(worktree) : worktree.head}
          </div>
        </div>
      )}
    </div>
  )
}

export class WorktreeListItem extends React.Component<IWorktreeListItemProps> {
  public render() {
    const { worktree, isCurrentWorktree, matches } = this.props
    const name = getWorktreeDisplayName(worktree)
    const description = getWorktreeDescription(worktree)
    const isMissing = worktree.isPrunable
    const icon = isCurrentWorktree
      ? octicons.check
      : isMissing
        ? octicons.alert
        : octicons.fileDirectory
    const className = classNames('worktrees-list-item', {
      'current-worktree': isCurrentWorktree,
      'missing-worktree': isMissing,
    })

    return (
      <Tooltip
        title={
          enableAccessibleListToolTips() ? null : (
            <div className="tooltip-content worktree-item-tooltip-content">
              {renderWorktreeListItemTooltip(worktree)}
            </div>
          )
        }
        mouseEnterDelay={0.4}
      >
        <div role="presentation" tabIndex={-1} className={className}>
          <Octicon className="icon" symbol={icon} />
          <div className="name worktree-item-name">
            <HighlightText text={name} highlight={matches.title} />
          </div>
          {isMissing && (
            <div className="missing-indicator worktree-missing-indicator">
              （缺失）
            </div>
          )}
          <div className="description worktree-item-description">
            {description}
          </div>
        </div>
      </Tooltip>
    )
  }
}

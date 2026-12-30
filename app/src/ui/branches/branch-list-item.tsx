import { Flex, Typography } from 'antd'
import * as React from 'react'

import { IMatches } from '../../lib/fuzzy-find'

import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'
import { HighlightText } from '../lib/highlight-text'
import { desktopToken as token } from '../lib/antd-theme'
import { dragAndDropManager } from '../../lib/drag-and-drop-manager'
import { DragType, DropTargetType } from '../../models/drag-drop'
import { Branch, BranchType } from '../../models/branch'
import { RelativeTime } from '../relative-time'
import classNames from 'classnames'

import { enableAccessibleListToolTips } from '../../lib/feature-flag'
import { getPreferAbsoluteDates } from '../../models/formatting-preferences'
import { formatDate } from '../../lib/format-date'

interface IBranchListItemProps {
  readonly branch: Branch

  /** The checked-out branch and the selection in a picker may differ. */
  readonly isCurrentBranch: boolean
  readonly isSelected?: boolean
  readonly isContextMenuOpen?: boolean

  /** The characters in the branch name to highlight */
  readonly matches: IMatches

  readonly authorDate: Date | undefined

  /** When a drag element has landed on a branch that is not current */
  readonly onDropOntoBranch?: (branch: Branch) => void

  /** When a drag element has landed on the current branch */
  readonly onDropOntoCurrentBranch?: () => void
}

interface IBranchListItemState {
  /**
   * Whether or not there's currently a draggable item being dragged
   * on top of the branch item. We use this in order to disable pointer
   * events when dragging.
   */
  readonly isDragInProgress: boolean
}

/** The branch component. */
export class BranchListItem extends React.Component<
  IBranchListItemProps,
  IBranchListItemState
> {
  public constructor(props: IBranchListItemProps) {
    super(props)
    this.state = { isDragInProgress: false }
  }

  private onMouseEnter = () => {
    if (dragAndDropManager.isDragInProgress) {
      this.setState({ isDragInProgress: true })
    }

    if (dragAndDropManager.isDragOfTypeInProgress(DragType.Commit)) {
      dragAndDropManager.emitEnterDropTarget({
        type: DropTargetType.Branch,
        branchName: this.props.branch.name,
      })
    }
  }

  private onMouseLeave = () => {
    this.setState({ isDragInProgress: false })

    if (dragAndDropManager.isDragOfTypeInProgress(DragType.Commit)) {
      dragAndDropManager.emitLeaveDropTarget()
    }
  }

  private onMouseUp = () => {
    const {
      onDropOntoBranch,
      onDropOntoCurrentBranch,
      branch,
      isCurrentBranch,
    } = this.props

    this.setState({ isDragInProgress: false })

    if (!dragAndDropManager.isDragOfTypeInProgress(DragType.Commit)) {
      return
    }

    if (onDropOntoBranch !== undefined && !isCurrentBranch) {
      onDropOntoBranch(branch)
    }

    if (onDropOntoCurrentBranch !== undefined && isCurrentBranch) {
      onDropOntoCurrentBranch()
    }
  }

  public render() {
    const {
      authorDate,
      isCurrentBranch,
      branch,
      isContextMenuOpen,
    } = this.props
    const { name } = branch

    const icon = isCurrentBranch ? octicons.check : octicons.gitBranch
    const className = classNames('branches-list-item', {
      'drop-target': this.state.isDragInProgress,
      selected: this.props.isSelected,
    })

    return (
      <div
        className={className}
        style={{
          height: '100%',
          paddingInlineEnd: token.padding,
          boxShadow: isContextMenuOpen
            ? `inset 0 0 0 2px ${token.colorPrimary}`
            : undefined,
        }}
        onMouseEnter={this.onMouseEnter}
        onMouseLeave={this.onMouseLeave}
        onMouseUp={this.onMouseUp}
      >
        <Octicon className="icon" symbol={icon} />
        <Typography.Text
          className="name"
          ellipsis={{
            tooltip: enableAccessibleListToolTips()
              ? false
              : { title: name, mouseEnterDelay: 0.4 },
          }}
          style={{ minWidth: 0, maxWidth: 'none', flex: 1, color: 'inherit' }}
        >
          <HighlightText text={name} highlight={this.props.matches.title} />
        </Typography.Text>
        {(branch.type === BranchType.Remote || authorDate) && (
          <Flex
            className="branch-list-metadata"
            align="center"
            gap={token.marginSM}
            style={{ flex: 'none' }}
          >
            {branch.type === BranchType.Remote && (
              <Typography.Text type="secondary">远程</Typography.Text>
            )}
            {authorDate &&
              (getPreferAbsoluteDates() ? (
                <span className="description">{formatDate(authorDate)}</span>
              ) : (
                <RelativeTime
                  className="description"
                  date={authorDate}
                  onlyRelative={true}
                  tooltip={!enableAccessibleListToolTips()}
                />
              ))}
          </Flex>
        )}
      </div>
    )
  }
}

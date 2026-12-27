import { Flex, Tag, Tooltip, Typography } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import * as React from 'react'
import { Commit } from '../../models/commit'
import { GitHubRepository } from '../../models/github-repository'
import { IAvatarUser, getAvatarUsersForCommit } from '../../models/avatar'
import { RichText } from '../lib/rich-text'
import { CommitAttribution } from '../lib/commit-attribution'
import { AvatarStack } from '../lib/avatar-stack'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'
import { Draggable } from '../lib/draggable'
import { dragAndDropManager } from '../../lib/drag-and-drop-manager'
import {
  DragType,
  DropTargetSelector,
  DropTargetType,
} from '../../models/drag-drop'
import classNames from 'classnames'
import { Account } from '../../models/account'
import { enableAccessibleListToolTips } from '../../lib/feature-flag'

import { formatCommitDate } from '../../lib/format-date'

interface ICommitProps {
  readonly gitHubRepository: GitHubRepository | null
  readonly commit: Commit
  readonly graph?: React.JSX.Element
  readonly branchNames?: ReadonlyArray<string>
  readonly selectedCommits: ReadonlyArray<Commit>
  readonly onRenderCommitDragElement?: (commit: Commit) => void
  readonly onRemoveDragElement?: () => void
  readonly onSquash?: (
    toSquash: ReadonlyArray<Commit>,
    squashOnto: Commit,
    isInvokedByContextMenu: boolean
  ) => void
  /**
   * Whether or not the commit can be dragged for certain operations like squash,
   * cherry-pick, reorder, etc. Defaults to false.
   */
  readonly isDraggable?: boolean
  readonly showUnpushedIndicator: boolean
  readonly disableSquashing?: boolean
  readonly unpushedIndicatorTitle?: string
  readonly accounts: ReadonlyArray<Account>
}

interface ICommitListItemState {
  readonly avatarUsers: ReadonlyArray<IAvatarUser>
}

/** A component which displays a single commit in a commit list. */
export class CommitListItem extends React.PureComponent<
  ICommitProps,
  ICommitListItemState
> {
  public constructor(props: ICommitProps) {
    super(props)

    this.state = {
      avatarUsers: getAvatarUsersForCommit(
        props.gitHubRepository,
        props.commit
      ),
    }
  }

  public componentWillReceiveProps(nextProps: ICommitProps) {
    if (nextProps.commit !== this.props.commit) {
      this.setState({
        avatarUsers: getAvatarUsersForCommit(
          nextProps.gitHubRepository,
          nextProps.commit
        ),
      })
    }
  }

  private onMouseUp = () => {
    const { onSquash, selectedCommits, commit, disableSquashing } = this.props
    if (
      disableSquashing !== true &&
      dragAndDropManager.isDragOfTypeInProgress(DragType.Commit) &&
      onSquash !== undefined &&
      // don't squash if dragging one commit and dropping onto itself
      selectedCommits.filter(c => c.sha !== commit.sha).length > 0
    ) {
      onSquash(selectedCommits, commit, false)
    }
  }

  private onMouseEnter = () => {
    const { selectedCommits, commit, disableSquashing } = this.props
    const isSelected =
      selectedCommits.find(c => c.sha === commit.sha) !== undefined
    if (
      disableSquashing !== true &&
      dragAndDropManager.isDragOfTypeInProgress(DragType.Commit) &&
      !isSelected
    ) {
      dragAndDropManager.emitEnterDropTarget({
        type: DropTargetType.Commit,
      })
    }
  }

  private onMouseLeave = () => {
    if (dragAndDropManager.isDragOfTypeInProgress(DragType.Commit)) {
      dragAndDropManager.emitLeaveDropTarget()
    }
  }

  public render() {
    const { commit, branchNames } = this.props
    const {
      author: { date },
    } = commit

    const isDraggable = this.props.isDraggable || false
    const hasEmptySummary = commit.summary.length === 0
    const commitSummary = hasEmptySummary ? '空提交信息' : commit.summary

    const summaryClassNames = classNames('summary', {
      'empty-summary': hasEmptySummary,
    })

    return (
      <Draggable
        isEnabled={isDraggable}
        onDragStart={this.onDragStart}
        onRenderDragElement={this.onRenderCommitDragElement}
        onRemoveDragElement={this.onRemoveDragElement}
        dropTargetSelectors={[
          DropTargetSelector.Branch,
          DropTargetSelector.PullRequest,
          DropTargetSelector.Commit,
          DropTargetSelector.ListInsertionPoint,
        ]}
      >
        <div
          className="commit"
          style={{
            background: this.props.selectedCommits.some(
              selected => selected.sha === commit.sha
            )
              ? token.colorPrimaryBg
              : undefined,
          }}
          onMouseEnter={this.onMouseEnter}
          onMouseLeave={this.onMouseLeave}
          onMouseUp={this.onMouseUp}
        >
          {this.props.graph}
          <div className="info">
            <div className="commit-heading">
              <RichText
                className={summaryClassNames}
                text={commitSummary}
                renderUrlsAsLinks={false}
              />
              {branchNames && (
                <span className="branch-tip">
                  <Octicon symbol={octicons.gitBranch} />
                  <Typography.Text
                    className="branch-tip-name"
                    ellipsis={{
                      tooltip: {
                        title: branchNames.join('、'),
                        mouseEnterDelay: 0.4,
                      },
                    }}
                    style={{ minWidth: 0, color: 'inherit' }}
                  >
                    {branchNames[0]}
                  </Typography.Text>
                  {branchNames.length > 1 && (
                    <span>+{branchNames.length - 1}</span>
                  )}
                </span>
              )}
              {this.renderCommitIndicators()}
            </div>
            <div className="description">
              <AvatarStack
                users={this.state.avatarUsers}
                accounts={this.props.accounts}
                tooltip={!enableAccessibleListToolTips()}
              />
              <div className="byline">
                <CommitAttribution avatarUsers={this.state.avatarUsers} />
              </div>
              <time className="commit-date">{formatCommitDate(date)}</time>
            </div>
          </div>
        </div>
      </Draggable>
    )
  }

  private renderCommitIndicators() {
    const tagIndicator = renderCommitListItemTags(this.props.commit.tags)
    const unpushedIndicator = this.renderUnpushedIndicator()

    if (tagIndicator || unpushedIndicator) {
      return (
        <Flex
          className="commit-indicators"
          align="center"
          gap={token.marginXXS}
          style={{
            marginLeft: 'auto',
            paddingLeft: token.paddingXXS,
            flex: '0 1 auto',
            minWidth: 0,
            maxWidth: '45%',
            height: token.fontSizeLG + token.marginXXS,
          }}
        >
          {tagIndicator}
          {unpushedIndicator}
        </Flex>
      )
    }

    return null
  }

  private renderUnpushedIndicator() {
    if (!this.props.showUnpushedIndicator) {
      return null
    }

    return (
      <Tooltip
        mouseEnterDelay={0.4}
        title={
          enableAccessibleListToolTips()
            ? null
            : this.props.unpushedIndicatorTitle
        }
      >
        <span
          className="unpushed-indicator"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            flex: 'none',
            padding: 0,
            margin: 0,
            color: token.colorPrimary,
          }}
        >
          <Octicon symbol={octicons.arrowUp} height={token.fontSizeLG} />
        </span>
      </Tooltip>
    )
  }

  private onDragStart = () => {
    // Removes active status from commit selection so they do not appear
    // highlighted in commit list.
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur()
    }
    dragAndDropManager.setDragData({
      type: DragType.Commit,
      commits: this.props.selectedCommits,
    })
  }

  private onRenderCommitDragElement = () => {
    if (this.props.onRenderCommitDragElement !== undefined) {
      this.props.onRenderCommitDragElement(this.props.commit)
    }
  }

  private onRemoveDragElement = () => {
    if (this.props.onRemoveDragElement !== undefined) {
      this.props.onRemoveDragElement()
    }
  }
}

function renderCommitListItemTags(tags: ReadonlyArray<string>) {
  if (tags.length === 0) {
    return null
  }
  const [firstTag] = tags
  return (
    <Tag
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: token.marginXXS,
        flex: '0 1 auto',
        minWidth: 0,
        margin: 0,
        paddingInline: token.paddingXXS,
        borderRadius: token.borderRadiusSM,
        lineHeight: `${token.fontSizeLG}px`,
        color: token.colorTextSecondary,
        background: token.colorBgContainer,
      }}
    >
      <Octicon symbol={octicons.tag} height={token.fontSize} />
      <Typography.Text
        ellipsis={{ tooltip: { title: tags.join('、'), mouseEnterDelay: 0.4 } }}
        style={{ minWidth: 0, color: 'inherit', fontSize: token.fontSizeSM }}
      >
        {firstTag}
      </Typography.Text>
      {tags.length > 1 && (
        <span style={{ flex: 'none' }}>+{tags.length - 1}</span>
      )}
    </Tag>
  )
}

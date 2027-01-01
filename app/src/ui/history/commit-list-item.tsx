import { Flex, Tag, Tooltip } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import * as React from 'react'
import type { Disposable } from 'event-kit'
import { Commit } from '../../models/commit'
import { BranchType } from '../../models/branch'
import type { Branch } from '../../models/branch'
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

import { formatDate } from '../../lib/format-date'

const indicatorHeight = token.controlHeightSM - token.paddingXXS

interface ICommitProps {
  readonly gitHubRepository: GitHubRepository | null
  readonly commit: Commit
  readonly isHead?: boolean
  readonly graph?: React.JSX.Element
  readonly branchRefs?: ReadonlyArray<Branch>
  readonly isSearchMatch?: boolean
  readonly compact?: boolean
  readonly selectedCommits: ReadonlyArray<Commit>
  readonly onRenderCommitDragElement?: (
    commit: Commit,
    selectedCommits: ReadonlyArray<Commit>
  ) => void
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
  readonly incomingBranch?: string
  readonly showUnpushedIndicator: boolean
  readonly disableSquashing?: boolean
  readonly unpushedIndicatorTitle?: string
  readonly accounts: ReadonlyArray<Account>
}

interface ICommitListItemState {
  readonly avatarUsers: ReadonlyArray<IAvatarUser>
  readonly isSquashTarget: boolean
}

/** A component which displays a single commit in a commit list. */
export class CommitListItem extends React.PureComponent<
  ICommitProps,
  ICommitListItemState
> {
  private squashSubscription?: Disposable

  public constructor(props: ICommitProps) {
    super(props)

    this.state = {
      isSquashTarget: false,
      avatarUsers: getAvatarUsersForCommit(
        props.gitHubRepository,
        props.commit
      ),
    }
  }

  public componentWillUnmount() {
    this.squashSubscription?.dispose()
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

  private get commitsToSquash() {
    const { commit, disableSquashing, isDraggable, onSquash } = this.props
    const { dragData } = dragAndDropManager
    return isDraggable &&
      disableSquashing !== true &&
      onSquash !== undefined &&
      dragAndDropManager.isDragOfTypeInProgress(DragType.Commit) &&
      dragData !== null &&
      !dragData.commits.some(c => c.sha === commit.sha)
      ? dragData.commits
      : null
  }

  private onMouseUp = (event: React.MouseEvent) => {
    const commits = this.commitsToSquash
    if (event.button === 0 && commits !== null && this.squashSubscription) {
      this.props.onSquash?.(commits, this.props.commit, false)
    }
  }

  private onMouseEnter = () => {
    if (!this.squashSubscription && this.commitsToSquash !== null) {
      this.squashSubscription = dragAndDropManager.onDragEnded(
        this.onMouseLeave
      )
      this.setState({ isSquashTarget: true })
      dragAndDropManager.emitEnterDropTarget({
        type: DropTargetType.Commit,
      })
    }
  }

  private onMouseLeave = () => {
    if (this.squashSubscription) {
      this.squashSubscription.dispose()
      this.squashSubscription = undefined
      this.setState({ isSquashTarget: false })
      dragAndDropManager.emitLeaveDropTarget()
    }
  }

  public render() {
    const { commit, compact } = this.props
    const {
      author: { date },
    } = commit
    const timestamp = formatDate(date)

    const isDraggable = this.props.isDraggable || false
    const squashing = this.state.isSquashTarget && this.commitsToSquash !== null
    const selected = this.props.selectedCommits.some(c => c.sha === commit.sha)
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
          className={classNames('commit history-commit-entry', {
            'commit-squash-target': squashing,
            'history-search-match': this.props.isSearchMatch,
          })}
          style={{
            fontWeight: this.props.isHead ? token.fontWeightStrong : undefined,
            background: squashing
              ? token.colorWarningBg
              : selected
                ? token.colorPrimaryBg
                : this.props.isSearchMatch
                  ? token.colorBgLayout
                  : undefined,
            boxShadow: squashing
              ? `inset 0 0 0 ${token.lineWidthBold}px ${token.colorWarningBorder}`
              : this.props.isSearchMatch
                ? `inset ${token.lineWidthBold}px 0 ${token.colorWarning}`
                : undefined,
          }}
          onMouseEnter={this.onMouseEnter}
          onMouseMove={this.onMouseEnter}
          onMouseLeave={this.onMouseLeave}
          onMouseUp={this.onMouseUp}
        >
          {this.props.graph}
          <div className="info history-commit-info">
            <div
              className="commit-heading"
              style={{ minHeight: indicatorHeight }}
            >
              {this.props.isHead && (
                <Tooltip title="当前本地分支的最新提交" mouseEnterDelay={0.4}>
                  <Tag
                    className="commit-head"
                    variant="solid"
                    color={token.colorPrimary}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      flex: 'none',
                      height: indicatorHeight,
                      marginInlineEnd: token.marginXXS,
                      paddingInline: token.paddingXXS,
                      fontFamily: token.fontFamilyCode,
                      lineHeight: token.lineHeightSM,
                    }}
                  >
                    HEAD
                  </Tag>
                </Tooltip>
              )}
              <Flex align="center" style={{ flex: 1, minWidth: 0 }}>
                <RichText
                  className={summaryClassNames}
                  text={commitSummary}
                  renderUrlsAsLinks={false}
                />
                {this.renderCommitIndicators(selected)}
              </Flex>
            </div>
            <div className="description">
              {!compact && (
                <AvatarStack
                  users={this.state.avatarUsers}
                  accounts={this.props.accounts}
                  tooltip={!enableAccessibleListToolTips()}
                />
              )}
              <div
                className="byline"
                title={`${commit.author.name} <${commit.author.email}>`}
              >
                <CommitAttribution avatarUsers={this.state.avatarUsers} />
              </div>
              <span
                className="commit-short-sha"
                title={commit.sha}
                style={{
                  flex: '0 1 auto',
                  minWidth: 0,
                  marginLeft: 'auto',
                  paddingInlineStart: token.paddingXXS,
                  fontFamily: token.fontFamilyCode,
                  fontSize: token.fontSizeSM,
                  color: token.colorTextSecondary,
                  maxWidth: compact ? '9ch' : '14ch',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {compact ? commit.shortSha.slice(0, 7) : commit.shortSha}
              </span>
              <time
                className="commit-date"
                title={timestamp}
                style={{ marginLeft: 0 }}
              >
                {timestamp}
              </time>
            </div>
          </div>
        </div>
      </Draggable>
    )
  }

  private renderCommitIndicators(selected: boolean) {
    const { branchRefs, compact } = this.props
    const hasBranches = branchRefs !== undefined && branchRefs.length > 0
    const tagIndicator = renderCommitListItemTags(this.props.commit.tags)
    const incoming = this.props.incomingBranch
    const unpushed = this.props.showUnpushedIndicator

    if (hasBranches || tagIndicator || incoming || unpushed) {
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
            maxWidth: hasBranches ? (tagIndicator ? '70%' : '55%') : '45%',
            height: indicatorHeight,
          }}
        >
          {hasBranches && renderBranchTips(branchRefs, selected, compact)}
          {tagIndicator}
          {incoming &&
            this.renderSyncIndicator(
              'incoming',
              `来自 ${incoming}，尚未合入当前分支`
            )}
          {unpushed &&
            this.renderSyncIndicator(
              'unpushed',
              this.props.unpushedIndicatorTitle
            )}
        </Flex>
      )
    }

    return null
  }

  private renderSyncIndicator(kind: 'incoming' | 'unpushed', title?: string) {
    const incoming = kind === 'incoming'
    return (
      <Tooltip
        mouseEnterDelay={0.4}
        title={enableAccessibleListToolTips() ? null : title}
      >
        <span
          className={`${kind}-indicator`}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            flex: 'none',
            padding: 0,
            margin: 0,
            color: incoming ? token.colorInfo : token.colorPrimary,
          }}
        >
          <Octicon
            symbol={incoming ? octicons.arrowDown : octicons.arrowUp}
            height={token.fontSizeLG}
          />
        </span>
      </Tooltip>
    )
  }

  private onDragStart = () => {
    // Let the drag preview take over from keyboard navigation.
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur()
    }
    dragAndDropManager.setDragData({
      type: DragType.Commit,
      commits: this.draggedCommits,
    })
  }

  // A quick drag can start before the selection update reaches this row.
  private get draggedCommits() {
    const { selectedCommits, commit } = this.props
    return selectedCommits.some(c => c.sha === commit.sha)
      ? selectedCommits
      : [commit]
  }

  private onRenderCommitDragElement = () => {
    if (this.props.onRenderCommitDragElement !== undefined) {
      this.props.onRenderCommitDragElement(
        this.props.commit,
        this.draggedCommits
      )
    }
  }

  private onRemoveDragElement = () => {
    if (this.props.onRemoveDragElement !== undefined) {
      this.props.onRemoveDragElement()
    }
  }
}

function renderBranchTips(
  branches: ReadonlyArray<Branch>,
  selected: boolean,
  compact = false
) {
  const first = branches[0]
  // 同一提交优先各显示一个远程分支和本地分支。
  const second = branches.find(b => b.type !== first.type) ?? branches[1]
  const visible = !compact && second ? [first, second] : [first]
  const remaining = branches.length - visible.length

  return (
    <Tooltip
      title={branches.map(b => b.name).join('、')}
      mouseEnterDelay={0.4}
    >
      <Flex
        className="branch-tips"
        align="center"
        gap={token.marginXXS}
        style={{
          flex: visible.length,
          minWidth: compact && remaining > 0 ? '3em' : 0,
          maxWidth: 'max-content',
          overflow: 'hidden',
        }}
      >
        {visible.map(branch => {
          const remote = branch.type === BranchType.Remote
          return (
            <Tag
              key={branch.ref}
              variant="filled"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: token.marginXXS / 2,
                flex: 1,
                minWidth: 0,
                maxWidth: 'max-content',
                overflow: 'hidden',
                border: 0,
                lineHeight: 'inherit',
                paddingInline: token.paddingXXS,
                color: remote ? token.colorInfo : token.colorPrimaryText,
                background: selected
                  ? token.colorBgContainer
                  : remote
                    ? token.colorFillTertiary
                    : token.colorPrimaryBg,
              }}
            >
              <span style={{ display: 'inline-flex' }}>
                <Octicon
                  symbol={remote ? octicons.cloud : octicons.gitBranch}
                  height={token.fontSizeSM}
                />
              </span>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {compact ? branch.nameWithoutRemote : branch.name}
              </span>
            </Tag>
          )
        })}
        {remaining > 0 && (
          <span style={{ flex: 'none', color: token.colorTextSecondary }}>
            +{remaining}
          </span>
        )}
      </Flex>
    </Tooltip>
  )
}

function renderCommitListItemTags(tags: ReadonlyArray<string>) {
  if (tags.length === 0) {
    return null
  }
  return (
    <Tooltip title={tags.join('、')} mouseEnterDelay={0.4}>
      <Tag
        className="commit-tag"
        variant="solid"
        color={token.colorPrimary}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: token.marginXXS,
          flex: 1,
          minWidth: 0,
          maxWidth: 'max-content',
          height: '100%',
          paddingInline: token.paddingXXS,
          overflow: 'hidden',
          fontSize: token.fontSizeSM,
          fontWeight: token.fontWeightStrong,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        <span style={{ display: 'inline-flex' }}>
          <Octicon symbol={octicons.tag} height={token.fontSizeLG} />
        </span>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {tags[0]}
        </span>
        {tags.length > 1 && (
          <span style={{ flex: 'none' }}>+{tags.length - 1}</span>
        )}
      </Tag>
    </Tooltip>
  )
}

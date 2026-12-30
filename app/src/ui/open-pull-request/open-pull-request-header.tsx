import { Button, Flex, Tag, Typography } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import { x as xIcon } from '../octicons/octicons.generated'
import { Octicon } from '../octicons'
import * as React from 'react'
import { Branch } from '../../models/branch'
import { BranchSelect } from '../branches/branch-select'

import { Repository } from '../../models/repository'
import { IChangesetData } from '../../lib/git'

export const OpenPullRequestDialogId = 'Dialog_Open_Pull_Request'

interface IOpenPullRequestDialogHeaderProps {
  readonly repository: Repository

  /** The base branch of the pull request */
  readonly baseBranch: Branch | null

  /** The branch of the pull request */
  readonly currentBranch: Branch

  /**
   * See IBranchesState.defaultBranch
   */
  readonly defaultBranch: Branch | null

  /**
   * Branches in the repo with the repo's default remote
   *
   * We only want branches that are also on dotcom such that, when we ask a user
   * to create a pull request, the base branch also exists on dotcom.
   */
  readonly prBaseBranches: ReadonlyArray<Branch>

  /**
   * Recent branches with the repo's default remote
   *
   * We only want branches that are also on dotcom such that, when we ask a user
   * to create a pull request, the base branch also exists on dotcom.
   */
  readonly prRecentBaseBranches: ReadonlyArray<Branch>

  /** The count of commits of the pull request */
  readonly commitCount: number

  /** The changeset data associated with the selected commit */
  readonly changesetData: IChangesetData

  /** When the branch selection changes */
  readonly onBranchChange: (branch: Branch) => void

  /**
   * Event triggered when the dialog is dismissed by the user in the
   * ways described in the dismissable prop.
   */
  readonly onDismissed?: () => void
}

/**
 * A header component for the open pull request dialog. Made to house the
 * base branch dropdown and merge details common to all pull request views.
 */
export class OpenPullRequestDialogHeader extends React.Component<IOpenPullRequestDialogHeaderProps> {
  public constructor(props: IOpenPullRequestDialogHeaderProps) {
    super(props)
  }

  public render() {
    const {
      baseBranch,
      currentBranch,
      changesetData,
      defaultBranch,
      prBaseBranches,
      prRecentBaseBranches,
      commitCount,
      onBranchChange,
      onDismissed,
    } = this.props
    const { linesAdded, linesDeleted } = changesetData

    return (
      <Flex
        vertical
        gap={token.marginXS}
        style={{ padding: `${token.paddingSM}px ${token.paddingLG}px` }}
      >
        <Flex className="dialog-header" align="center" gap={token.marginXS}>
          <Typography.Title
            level={5}
            id={OpenPullRequestDialogId}
            style={{ margin: 0, flex: 1 }}
          >
            打开拉取请求
          </Typography.Title>
          <Button
            type="text"
            size="small"
            className="close"
            title="关闭"
            onClick={onDismissed}
            icon={<Octicon symbol={xIcon} />}
          />
        </Flex>
        <Flex align="center" gap={token.marginXXS} wrap>
          将 <Tag>{currentBranch.name}</Tag> 的 {commitCount} 个提交合并到
          <BranchSelect
            repository={this.props.repository}
            branch={baseBranch}
            defaultBranch={defaultBranch}
            currentBranch={currentBranch}
            allBranches={prBaseBranches}
            recentBranches={prRecentBaseBranches}
            onChange={onBranchChange}
            noBranchesMessage={
              <>
                <p>找不到该远程分支。</p>
                <p>只能向远程分支发起拉取请求。</p>
              </>
            }
          />
        </Flex>
        <div className="lines-added-deleted">
          <span className="sr-only">更改行数：</span>
          <span className="lines-added">新增 {linesAdded} 行</span>
          <span>，</span>
          <span className="lines-deleted">删除 {linesDeleted} 行</span>
        </div>
      </Flex>
    )
  }
}

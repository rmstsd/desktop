import { IMenuItem } from '../../lib/menu-item'
import type { IRepositoryState } from '../../lib/app-state'
import { isRepositoryAffectedByAssistedCommit } from '../../lib/git/repository-operation'
import { isAssistedCommitRepositoryLocked } from '../../models/assisted-commit-run'
import { TipState } from '../../models/tip'
import { writeClipboardText } from '../main-process-proxy'
import { Branch, BranchType } from '../../models/branch'
import { PopupType } from '../../models/popup'
import type { Repository } from '../../models/repository'
import type { Dispatcher } from '../dispatcher'

/** Actions that require a checked-out branch and an idle repository. */
export interface IBranchOperations {
  readonly currentBranch: Branch
  readonly repository: Repository
  readonly dispatcher: Dispatcher
  readonly onBeforeAction?: () => void
}

export function areBranchActionsLocked(
  repository: Repository,
  state: IRepositoryState
) {
  return (
    state.branchesState.tip.kind === TipState.Unknown ||
    state.checkoutProgress !== null ||
    state.isCommitting ||
    state.changesState.conflictState !== null ||
    isAssistedCommitRepositoryLocked(state.changesState.assistedCommit) ||
    isRepositoryAffectedByAssistedCommit(repository.path)
  )
}

interface IBranchContextMenuConfig {
  readonly branch: Branch
  readonly operations?: IBranchOperations
  readonly onShowHistory?: () => void
  readonly onCheckoutBranch?: () => void
  readonly onRenameBranch?: (branchName: string) => void
  readonly onViewBranchOnGitHub?: () => void
  readonly onViewPullRequestOnGitHub?: () => void
  readonly onDeleteBranch?: (branchName: string) => void
  readonly onCheckoutInNewWorktree?: (branch: Branch) => void
}

export function generateBranchContextMenuItems(
  config: IBranchContextMenuConfig
): IMenuItem[] {
  const {
    branch,
    operations,
    onShowHistory,
    onCheckoutBranch,
    onRenameBranch,
    onViewBranchOnGitHub,
    onViewPullRequestOnGitHub,
    onDeleteBranch,
    onCheckoutInNewWorktree,
  } = config
  const items = new Array<IMenuItem>()

  if (onShowHistory !== undefined) {
    items.push({ label: '查看提交记录', action: onShowHistory })
  }

  if (onCheckoutBranch !== undefined) {
    items.push({ label: '切换到此分支', action: onCheckoutBranch })
  }

  if (operations !== undefined) {
    const { currentBranch, dispatcher, repository, onBeforeAction } = operations
    const isCurrent = branch.ref === currentBranch.ref
    const initialBranch = isCurrent ? undefined : branch
    if (items.length > 0) {
      items.push({ type: 'separator' })
    }
    if (!isCurrent) {
      items.push({
        label: '与当前分支比较',
        action: () => {
          onBeforeAction?.()
          dispatcher.showBranchComparison(repository, branch)
        },
      })
    }
    const merge = (squash: boolean) => {
      onBeforeAction?.()
      dispatcher.startMergeBranchOperation(repository, squash, initialBranch)
    }
    items.push(
      {
        label: isCurrent ? '合并其他分支' : '合并到当前分支',
        action: () => merge(false),
      },
      {
        label: isCurrent ? '压缩合并其他分支' : '压缩合并到当前分支',
        action: () => merge(true),
      },
      {
        label: isCurrent ? '变基当前分支' : '将当前分支变基到此分支',
        action: () => {
          onBeforeAction?.()
          dispatcher.showRebaseDialog(repository, initialBranch)
        },
      },
      { type: 'separator' }
    )
  }

  if (onRenameBranch !== undefined) {
    items.push({
      label: '重命名',
      action: () => onRenameBranch(branch.name),
      enabled: branch.type === BranchType.Local,
    })
  }

  items.push({
    label: '复制分支名称',
    action: () => writeClipboardText(branch.name),
  })

  if (onViewBranchOnGitHub !== undefined) {
    items.push({
      label: '在 GitHub 上查看分支',
      action: () => onViewBranchOnGitHub(),
    })
  }

  if (onViewPullRequestOnGitHub !== undefined) {
    items.push({
      label: '在 GitHub 上查看拉取请求',
      action: () => onViewPullRequestOnGitHub(),
    })
  }

  if (onCheckoutInNewWorktree !== undefined) {
    items.push({
      label: '在新工作树中检出',
      action: () => onCheckoutInNewWorktree(branch),
    })
  }

  if (onDeleteBranch !== undefined) {
    items.push({ type: 'separator' })
    items.push({
      label: '删除',
      action: () => onDeleteBranch(branch.name),
    })
  }

  return items
}

/** Open the appropriate confirmation dialog for deleting a branch. */
export async function confirmBranchDeletion(
  dispatcher: Dispatcher,
  repository: Repository,
  branch: Branch
) {
  if (branch.type === BranchType.Remote) {
    dispatcher.showPopup({
      type: PopupType.DeleteRemoteBranch,
      repository,
      branch,
    })
    return
  }

  try {
    const aheadBehind = await dispatcher.getBranchAheadBehind(
      repository,
      branch
    )
    dispatcher.showPopup({
      type: PopupType.DeleteBranch,
      repository,
      branch,
      existsOnRemote: aheadBehind !== null,
    })
  } catch (error) {
    await dispatcher.postError(error)
  }
}

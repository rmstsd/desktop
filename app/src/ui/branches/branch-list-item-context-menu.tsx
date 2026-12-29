import { IMenuItem } from '../../lib/menu-item'
import { writeClipboardText } from '../main-process-proxy'
import { Branch, BranchType } from '../../models/branch'
import { PopupType } from '../../models/popup'
import type { Repository } from '../../models/repository'
import type { Dispatcher } from '../dispatcher'

/** Actions that require a checked-out branch and an idle repository. */
export interface IBranchOperations {
  readonly currentBranch: Branch
  readonly canDeleteCurrent: boolean
  readonly repository: Repository
  readonly dispatcher: Dispatcher
  readonly onBeforeAction?: () => void
}

interface IBranchContextMenuConfig {
  readonly branch: Branch
  readonly operations?: IBranchOperations
  readonly onShowHistory?: () => void
  readonly onCheckoutBranch?: () => void
  readonly checkoutTarget?: Branch
  readonly onRenameBranch?: (branch: Branch) => void
  readonly onViewBranchOnGitHub?: () => void
  readonly onDeleteBranch?: (branch: Branch) => void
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
    onDeleteBranch,
    onCheckoutInNewWorktree,
  } = config
  const items = new Array<IMenuItem>()
  const isCurrent = branch.ref === operations?.currentBranch.ref

  if (onShowHistory !== undefined) {
    items.push({ label: '查看提交记录', action: onShowHistory })
  }

  if (onCheckoutBranch !== undefined) {
    const { checkoutTarget } = config
    const label =
      checkoutTarget && checkoutTarget.ref !== branch.ref
        ? `切换到本地分支「${checkoutTarget.name}」`
        : '切换到此分支'
    items.push({ label, action: onCheckoutBranch })
  }

  if (operations !== undefined) {
    const { dispatcher, repository, onBeforeAction } = operations
    const initialBranch = isCurrent ? undefined : branch
    const branchActions = new Array<IMenuItem>()

    const beforeAction = () => onBeforeAction?.()

    if (!isCurrent) {
      branchActions.push({
        label: '与当前分支比较',
        action: () => {
          beforeAction()
          dispatcher.showBranchComparison(repository, branch)
        },
      })
    }

    const merge = (squash: boolean) => {
      beforeAction()
      dispatcher.startMergeBranchOperation(repository, squash, initialBranch)
    }
    branchActions.push(
      {
        label: isCurrent ? '合并其他分支…' : '将此分支合并到当前分支',
        action: () => merge(false),
      },
      {
        label: isCurrent
          ? '压缩合并其他分支…'
          : '将此分支压缩合并到当前分支',
        action: () => merge(true),
      },
      {
        label: isCurrent
          ? '将当前分支变基到其他分支…'
          : '将当前分支变基到此分支',
        action: () => {
          beforeAction()
          dispatcher.showRebaseDialog(repository, initialBranch)
        },
      }
    )

    if (items.length > 0) {
      items.push({ type: 'separator' })
    }
    items.push({ label: '分支操作', submenu: branchActions })
    items.push({ type: 'separator' })
  }

  if (onRenameBranch !== undefined && branch.type === BranchType.Local) {
    items.push({
      label: '重命名',
      action: () => onRenameBranch(branch),
    })
  }

  items.push({
    label: '复制分支名称',
    action: () => writeClipboardText(branch.nameWithoutRemote),
  })

  if (onViewBranchOnGitHub !== undefined) {
    items.push({
      label: '在 GitHub 上查看分支',
      action: () => onViewBranchOnGitHub(),
    })
  }

  if (onCheckoutInNewWorktree !== undefined && !isCurrent) {
    items.push({
      label: '在新工作树中检出',
      action: () => onCheckoutInNewWorktree(branch),
    })
  }

  if (onDeleteBranch && (!isCurrent || operations?.canDeleteCurrent)) {
    items.push({ type: 'separator' })
    items.push({
      label:
        branch.type === BranchType.Remote ? '删除远程分支' : '删除本地分支',
      action: () => onDeleteBranch(branch),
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

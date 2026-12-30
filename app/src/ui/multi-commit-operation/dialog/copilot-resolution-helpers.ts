import { ManualConflictResolution } from '../../../models/manual-conflict-resolution'
import {
  ConflictedFileStatus,
  GitStatusEntry,
  isManualConflict,
  ManualConflict,
} from '../../../models/status'
import * as octicons from '../../octicons/octicons.generated'

export type CopilotFileResolutionChoice = 'copilot' | 'ours' | 'theirs'

// 保留发送给 Copilot 的原始上下文，只翻译界面上显示的跳过原因。
const skippedFileReasons = new Map([
  ['File path could not be resolved safely', '无法安全地解析文件路径'],
  ['File path is outside the repository', '文件路径超出仓库范围'],
  ['File too large to resolve automatically', '文件过大，无法自动解决冲突'],
  ['File could not be read', '无法读取文件'],
  ['No conflict markers found', '未找到冲突标记'],
  [
    'Conflict contains lines too long to resolve automatically',
    '冲突中有过长的行，无法自动解决',
  ],
  [
    'Conflict region too large to resolve automatically',
    '冲突区域过大，无法自动解决',
  ],
])

export function getSkippedFileReason(reason: string) {
  return skippedFileReasons.get(reason) ?? reason
}

/** Label and icon for each resolution choice. */
export const resolutionChoices = {
  copilot: { label: 'Copilot', icon: octicons.copilot },
  ours: { label: '当前版本', icon: octicons.chevronLeft },
  theirs: { label: '传入版本', icon: octicons.chevronRight },
} as const

/**
 * Derive the resolution choice for a file from the manual resolutions map.
 * Defaults to 'copilot' when no manual override is set.
 */
export function getResolutionChoiceForFile(
  path: string,
  manualResolutions: Map<string, ManualConflictResolution>
): CopilotFileResolutionChoice {
  const manual = manualResolutions.get(path)
  if (manual === ManualConflictResolution.ours) {
    return 'ours'
  }
  if (manual === ManualConflictResolution.theirs) {
    return 'theirs'
  }
  return 'copilot'
}

/**
 * Returns true when the conflicted file status represents a delete-vs-modify
 * conflict: one side deleted the file, the other modified it.
 */
export function isDeleteConflictFile(
  status: ConflictedFileStatus
): status is ManualConflict {
  if (!isManualConflict(status)) {
    return false
  }
  const { us, them } = status.entry
  return (
    (us === GitStatusEntry.Deleted && them !== GitStatusEntry.Deleted) ||
    (them === GitStatusEntry.Deleted && us !== GitStatusEntry.Deleted)
  )
}

/**
 * For a delete-vs-modify conflict, returns which side deleted the file.
 */
export function getDeletedSide(
  status: ManualConflict
): 'ours' | 'theirs' | undefined {
  if (status.entry.us === GitStatusEntry.Deleted) {
    return 'ours'
  }
  if (status.entry.them === GitStatusEntry.Deleted) {
    return 'theirs'
  }
  return undefined
}

/**
 * 删除与修改冲突时，标明删除和保留操作各自对应的分支。
 */
export function getDeleteConflictLabels(
  status: ManualConflict,
  ourBranch?: string,
  theirBranch?: string
): { readonly oursLabel: string; readonly theirsLabel: string } {
  const deletedByUs = getDeletedSide(status) === 'ours'
  const deletedBranch = deletedByUs ? ourBranch : theirBranch
  const keptBranch = deletedByUs ? theirBranch : ourBranch
  const deleteLabel = deletedBranch
    ? `删除文件（${deletedBranch} 上已删除）`
    : '删除文件'
  const keepLabel = keptBranch ? `保留 ${keptBranch} 上的文件` : '保留文件'
  return deletedByUs
    ? { oursLabel: deleteLabel, theirsLabel: keepLabel }
    : { oursLabel: keepLabel, theirsLabel: deleteLabel }
}

/**
 * For a delete-vs-modify conflict, returns the resolution choice label
 * ("Keep file" or "Delete file") for the current choice.
 */
export function getDeleteConflictChoiceLabel(
  choice: CopilotFileResolutionChoice,
  status: ManualConflict
): string {
  const deletedSide = getDeletedSide(status)

  if (choice === 'copilot') {
    return 'Copilot'
  }

  if (deletedSide === 'ours') {
    return choice === 'ours' ? '删除文件' : '保留文件'
  }

  return choice === 'ours' ? '保留文件' : '删除文件'
}

/**
 * Returns the ours/theirs dropdown labels for a conflicted file, handling
 * both delete-vs-modify and regular text conflicts.
 */
export function getOursTheirsLabels(
  status: ConflictedFileStatus | undefined,
  ourBranch?: string,
  theirBranch?: string
): { readonly oursLabel: string; readonly theirsLabel: string } {
  if (status !== undefined && isDeleteConflictFile(status)) {
    return getDeleteConflictLabels(status, ourBranch, theirBranch)
  }

  const oursLabel = ourBranch ? `使用当前版本（${ourBranch}）` : '使用当前版本'
  const theirsLabel = theirBranch
    ? `使用传入版本（${theirBranch}）`
    : '使用传入版本'
  return { oursLabel, theirsLabel }
}

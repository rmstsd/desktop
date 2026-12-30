import { MultiCommitOperationKind } from '../../models/multi-commit-operation'

/** 操作标识保留原值，仅在界面中使用中文名称。 */
export const operationNames: Record<
  MultiCommitOperationKind | 'Amend',
  string
> = {
  Amend: '修改最后一次提交',
  [MultiCommitOperationKind.Rebase]: '变基',
  [MultiCommitOperationKind.Squash]: '压缩提交',
  [MultiCommitOperationKind.Reorder]: '调整提交顺序',
  [MultiCommitOperationKind.CherryPick]: '拣选提交',
  [MultiCommitOperationKind.Merge]: '合并',
}

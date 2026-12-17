import * as React from 'react'
import { hasConflictedFiles } from '../../lib/status'
import { TipState } from '../../models/tip'
import { areBranchActionsLocked } from '../branches/branch-list-item-context-menu'
import * as octicons from '../octicons/octicons.generated'
import { ToolbarButton } from './button'
import { IPushPullButtonsProps, PushPullButtons } from './push-pull-button'

interface IRepositoryToolbarActionsProps
  extends Omit<IPushPullButtonsProps, 'disabled'> {
  readonly onCreateBranch: () => void
}

export function RepositoryToolbarActions({
  onCreateBranch,
  ...props
}: IRepositoryToolbarActionsProps) {
  const { dispatcher, repository, repositoryState } = props
  const { branchesState, changesState, pushPullFetchProgress } = repositoryState
  const { workingDirectory } = changesState
  const locked = areBranchActionsLocked(repository, repositoryState)
  const busy = locked || pushPullFetchProgress !== null
  const stash = React.useCallback(
    () => dispatcher.createStashForCurrentBranch(repository),
    [dispatcher, repository]
  )
  const canStash =
    !busy &&
    branchesState.tip.kind === TipState.Valid &&
    workingDirectory.files.length > 0 &&
    !hasConflictedFiles(workingDirectory)

  return (
    <div className="repository-toolbar-actions">
      <PushPullButtons {...props} key={repository.id} disabled={locked} />
      <ToolbarButton
        title="新建分支"
        icon={octicons.gitBranch}
        disabled={busy || branchesState.tip.kind === TipState.Unborn}
        onClick={onCreateBranch}
      />
      <ToolbarButton
        title="贮藏"
        icon={octicons.archive}
        tooltip="贮藏当前分支的所有更改"
        disabled={!canStash}
        onClick={stash}
      />
    </div>
  )
}

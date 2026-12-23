import { Button } from '@heroui/react/button'
import { Octicon } from '../octicons'
import { Tooltip } from '@heroui/react/tooltip'
import * as React from 'react'
import { hasConflictedFiles } from '../../lib/status'
import { TipState } from '../../models/tip'
import { areBranchActionsLocked } from '../branches/branch-list-item-context-menu'
import * as octicons from '../octicons/octicons.generated'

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
      <div className="toolbar-button">
        <Button
          variant="ghost"
          isDisabled={busy || branchesState.tip.kind === TipState.Unborn}
          onPress={onCreateBranch}
        >
          <Octicon symbol={octicons.gitBranch} className="icon" />
          <div className="text">
            <div className="title">新建分支</div>
          </div>
        </Button>
      </div>
      <div className="toolbar-button">
        <Tooltip delay={400}>
          <Button variant="ghost" isDisabled={!canStash} onPress={stash}>
            <Octicon symbol={octicons.archive} className="icon" />
            <div className="text">
              <div className="title">贮藏</div>
            </div>
          </Button>
          <Tooltip.Content placement="bottom">
            贮藏当前分支的所有更改
          </Tooltip.Content>
        </Tooltip>
      </div>
    </div>
  )
}

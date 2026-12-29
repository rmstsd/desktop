import { Divider, Flex, Grid } from 'antd'
import { ActionButton } from './action-button'
import { desktopToken as token } from '../lib/antd-theme'
import { Octicon } from '../octicons'
import * as React from 'react'
import { hasConflictedFiles } from '../../lib/status'
import { TipState } from '../../models/tip'
import { areBranchActionsLocked } from '../branches/branch-list-item-context-menu'
import * as octicons from '../octicons/octicons.generated'

import { IPushPullButtonsProps, PushPullButtons } from './push-pull-button'

interface IRepositoryToolbarActionsProps extends Omit<
  IPushPullButtonsProps,
  'disabled' | 'compact'
> {
  readonly onCreateBranch: () => void
}

export function RepositoryToolbarActions({
  onCreateBranch,
  ...props
}: IRepositoryToolbarActionsProps) {
  const { dispatcher, repository, repositoryState } = props
  const compact = !Grid.useBreakpoint().lg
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
    <Flex
      className="repository-toolbar-actions"
      align="center"
      gap={token.marginXXS}
    >
      <PushPullButtons
        {...props}
        key={repository.id}
        compact={compact}
        disabled={locked}
      />
      <Divider
        orientation="vertical"
        style={{ marginInline: 0, height: token.controlHeightSM }}
      />
      <ActionButton
        label="新建分支"
        compact={compact}
        icon={<Octicon symbol={octicons.gitBranch} height={token.fontSizeLG} />}
        disabled={busy || branchesState.tip.kind === TipState.Unborn}
        onClick={onCreateBranch}
        title={compact ? '新建分支' : undefined}
      ></ActionButton>
      <ActionButton
        label="贮藏"
        compact={compact}
        icon={<Octicon symbol={octicons.archive} height={token.fontSizeLG} />}
        disabled={!canStash}
        onClick={stash}
        title={compact ? '贮藏' : undefined}
      ></ActionButton>
    </Flex>
  )
}

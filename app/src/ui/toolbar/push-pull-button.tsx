import * as React from 'react'
import { IRepositoryState } from '../../lib/app-state'
import { formatCompactNumber } from '../../lib/format-number'
import {
  ForcePushBranchState,
  getCurrentBranchForcePushState,
} from '../../lib/rebase'
import { FetchType } from '../../models/fetch'
import { Repository } from '../../models/repository'
import { TipState } from '../../models/tip'
import { AriaLiveContainer } from '../accessibility/aria-live-container'
import { Dispatcher } from '../dispatcher'
import { syncClockwise } from '../octicons'
import * as octicons from '../octicons/octicons.generated'
import { ToolbarButton } from './button'
import {
  DropdownState,
  ToolbarDropdown,
  ToolbarDropdownStyle,
} from './dropdown'
import { ForcePushDropdown } from './push-pull-button-dropdown'

export interface IPushPullButtonsProps {
  readonly repository: Repository
  readonly repositoryState: IRepositoryState
  readonly dispatcher: Dispatcher
  readonly disabled: boolean
  readonly shouldNudge: boolean
  readonly isDropdownOpen: boolean
  readonly askForConfirmationOnForcePush: boolean
  readonly enableFocusTrap: boolean
  readonly onDropdownStateChanged: (state: DropdownState) => void
}

const actionLabels = { fetch: '获取', pull: '拉取', push: '推送' }
type NetworkAction = keyof typeof actionLabels

function renderCount(count: number) {
  return count > 0 ? (
    <span className="ahead-behind">{formatCompactNumber(count)}</span>
  ) : null
}

export function PushPullButtons({
  repository,
  repositoryState,
  dispatcher,
  disabled,
  shouldNudge,
  isDropdownOpen,
  askForConfirmationOnForcePush,
  enableFocusTrap,
  onDropdownStateChanged,
}: IPushPullButtonsProps) {
  const {
    aheadBehind,
    branchesState,
    isPushPullFetchInProgress,
    lastFetched,
    pushPullFetchProgress: progress,
    remote,
    tagsToPush,
  } = repositoryState
  const { tip, pullWithRebase } = branchesState
  const branch = tip.kind === TipState.Valid ? tip.branch : null
  const upstream = branch?.upstream
  const remoteName = branch?.upstreamRemoteName ?? remote?.name
  const target =
    upstream && branch.upstreamWithoutRemote !== branch.name
      ? upstream
      : remoteName
  const busy = disabled || isPushPullFetchInProgress || progress !== null
  const canPush = !busy && branch !== null
  const showForcePush =
    canPush &&
    !!upstream &&
    !!target &&
    getCurrentBranchForcePushState(branchesState, aheadBehind) !==
      ForcePushBranchState.NotAvailable

  // Keep progress on the same button through the final generic refresh.
  const [action, setAction] = React.useState<NetworkAction | null>(null)
  const [message, setMessage] = React.useState<string | null>(null)
  const kind = progress?.kind
  const active =
    kind === 'fetch' || kind === 'push' || kind === 'pull' ? kind : action
  React.useEffect(() => {
    if (progress !== null) {
      setAction(active)
      setMessage(
        `${progress.title ?? '正在同步'} ${progress.description ?? '请稍候…'}`
      )
    } else if (action !== null) {
      setMessage(`${actionLabels[action]}已完成`)
      setAction(null)
    }
  }, [progress, active, action])

  // A background refresh can remove the force push option while it is open.
  React.useEffect(() => {
    if (isDropdownOpen && !showForcePush) {
      onDropdownStateChanged('closed')
    }
  }, [isDropdownOpen, showForcePush, onDropdownStateChanged])

  function progressProps(name: NetworkAction, tooltip: string) {
    if (progress === null || (active ?? 'fetch') !== name) {
      return { tooltip }
    }

    return {
      icon: syncClockwise,
      iconClassName: 'spin',
      progressValue: progress.value,
      tooltip: progress.description || progress.title || tooltip,
    }
  }

  const fetchTooltip = remoteName
    ? `从 ${remoteName} 获取，${
        lastFetched
          ? '上次获取于 ' + lastFetched.toLocaleString('zh-CN')
          : '尚未获取'
      }`
    : '尚未配置远程仓库'
  const pullTooltip = upstream
    ? `从 ${target} 拉取${pullWithRebase ? '并变基' : ''}`
    : '当前分支尚未关联上游分支'
  const pushTooltip =
    remote === null
      ? '将此仓库发布到 GitHub'
      : upstream
      ? `推送到 ${target}`
      : `将当前分支发布到 ${remote.name}`

  const fetch = React.useCallback(
    () => dispatcher.fetch(repository, FetchType.UserInitiatedTask),
    [dispatcher, repository]
  )
  const pull = React.useCallback(
    () => dispatcher.pull(repository),
    [dispatcher, repository]
  )
  const push = React.useCallback(() => {
    if (isDropdownOpen) {
      onDropdownStateChanged('closed')
    }
    dispatcher.push(repository)
  }, [dispatcher, repository, isDropdownOpen, onDropdownStateChanged])
  const pushProps = {
    title: actionLabels.push,
    icon: octicons.arrowUp,
    disabled: !canPush,
    onClick: push,
    ...progressProps('push', pushTooltip),
  }
  const pushCount = renderCount(
    (aheadBehind?.ahead ?? 0) + (tagsToPush?.length ?? 0)
  )
  const forcePush = React.useCallback(() => {
    onDropdownStateChanged('closed')
    dispatcher.confirmOrForcePush(repository)
  }, [dispatcher, repository, onDropdownStateChanged])
  const renderForcePush = React.useCallback(
    () =>
      !target ? null : (
        <ForcePushDropdown
          remoteName={target}
          askForConfirmationOnForcePush={askForConfirmationOnForcePush}
          onForcePush={forcePush}
        />
      ),
    [target, askForConfirmationOnForcePush, forcePush]
  )

  return (
    <>
      <ToolbarButton
        title={actionLabels.fetch}
        icon={syncClockwise}
        disabled={busy || remote === null}
        onClick={fetch}
        {...progressProps('fetch', fetchTooltip)}
      />
      <ToolbarButton
        title={actionLabels.pull}
        icon={octicons.arrowDown}
        disabled={busy || !upstream || remote === null}
        onClick={pull}
        {...progressProps('pull', pullTooltip)}
      >
        {renderCount(aheadBehind?.behind ?? 0)}
      </ToolbarButton>
      {showForcePush ? (
        <ToolbarDropdown
          {...pushProps}
          dropdownStyle={ToolbarDropdownStyle.MultiOption}
          dropdownState={isDropdownOpen ? 'open' : 'closed'}
          onDropdownStateChanged={onDropdownStateChanged}
          enableFocusTrap={enableFocusTrap}
          foldoutStyleOverrides={{ width: 'min(280px, 55vw)' }}
          dropdownContentRenderer={renderForcePush}
        >
          {pushCount}
        </ToolbarDropdown>
      ) : (
        <ToolbarButton
          {...pushProps}
          className={
            shouldNudge && !upstream ? 'nudge-arrow nudge-arrow-up' : undefined
          }
        >
          {pushCount}
        </ToolbarButton>
      )}
      <AriaLiveContainer message={message} />
    </>
  )
}

import { Surface } from '@heroui/react/surface'
import {
  positionFoldout,
  dismissFoldout,
  foldoutFocusOptions,
} from '../window/foldout'
import { FocusTrap } from 'focus-trap-react'
import { controlAttributes } from '../lib/aria-types'
import { Button } from '@heroui/react/button'
import { ProgressBar } from '@heroui/react/progress-bar'
import { Octicon } from '../octicons'
import { Spinner } from '@heroui/react/spinner'
import { Tooltip } from '@heroui/react/tooltip'
import classNames from 'classnames'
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

import { DropdownState } from '../window/foldout'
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
  const fetchProgress = progressProps('fetch', fetchTooltip)
  const pullProgress = progressProps('pull', pullTooltip)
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

  const pushButton = (
    <div
      className={classNames(
        'toolbar-button',
        shouldNudge && !upstream ? 'nudge-arrow nudge-arrow-up' : undefined,
        { 'has-progress': pushProps.progressValue !== undefined }
      )}
    >
      <Tooltip delay={400} isDisabled={!pushProps.tooltip}>
        <Button variant="ghost" isDisabled={pushProps.disabled} onPress={push}>
          {pushProps.progressValue !== undefined && (
            <ProgressBar
              className="progress"
              maxValue={1}
              value={pushProps.progressValue}
            >
              <ProgressBar.Track>
                <ProgressBar.Fill />
              </ProgressBar.Track>
            </ProgressBar>
          )}
          {pushProps.iconClassName === 'spin' ? (
            <Spinner size="sm" color="current" className="icon" />
          ) : (
            <Octicon symbol={pushProps.icon} className="icon" />
          )}
          <div className="text">
            <div className="title">{pushProps.title}</div>
          </div>
          {pushCount}
        </Button>
        <Tooltip.Content placement="bottom">
          {pushProps.tooltip}
        </Tooltip.Content>
      </Tooltip>
    </div>
  )
  return (
    <>
      <div
        className={classNames('toolbar-button', {
          'has-progress': fetchProgress.progressValue !== undefined,
        })}
      >
        <Tooltip delay={400} isDisabled={!fetchProgress.tooltip}>
          <Button
            variant="ghost"
            isDisabled={busy || remote === null}
            onPress={fetch}
          >
            {fetchProgress.progressValue !== undefined && (
              <ProgressBar
                className="progress"
                maxValue={1}
                value={fetchProgress.progressValue}
              >
                <ProgressBar.Track>
                  <ProgressBar.Fill />
                </ProgressBar.Track>
              </ProgressBar>
            )}
            {fetchProgress.iconClassName === 'spin' ? (
              <Spinner size="sm" color="current" className="icon" />
            ) : (
              <Octicon symbol={syncClockwise} className="icon" />
            )}
            <div className="text">
              <div className="title">{actionLabels.fetch}</div>
            </div>
          </Button>
          <Tooltip.Content placement="bottom">
            {fetchProgress.tooltip}
          </Tooltip.Content>
        </Tooltip>
      </div>
      <div
        className={classNames('toolbar-button', {
          'has-progress': pullProgress.progressValue !== undefined,
        })}
      >
        <Tooltip delay={400} isDisabled={!pullProgress.tooltip}>
          <Button
            variant="ghost"
            isDisabled={busy || !upstream || remote === null}
            onPress={pull}
          >
            {pullProgress.progressValue !== undefined && (
              <ProgressBar
                className="progress"
                maxValue={1}
                value={pullProgress.progressValue}
              >
                <ProgressBar.Track>
                  <ProgressBar.Fill />
                </ProgressBar.Track>
              </ProgressBar>
            )}
            {pullProgress.iconClassName === 'spin' ? (
              <Spinner size="sm" color="current" className="icon" />
            ) : (
              <Octicon symbol={octicons.arrowDown} className="icon" />
            )}
            <div className="text">
              <div className="title">{actionLabels.pull}</div>
            </div>
            {renderCount(aheadBehind?.behind ?? 0)}
          </Button>
          <Tooltip.Content placement="bottom">
            {pullProgress.tooltip}
          </Tooltip.Content>
        </Tooltip>
      </div>
      {showForcePush ? (
        <div
          className={classNames(
            'toolbar-dropdown multi-option-style',
            isDropdownOpen ? 'open' : 'closed'
          )}
        >
          {isDropdownOpen && (
            <FocusTrap
              active={enableFocusTrap}
              focusTrapOptions={foldoutFocusOptions}
            >
              <div id="foldout-container" ref={positionFoldout}>
                <div
                  className="overlay"
                  tabIndex={-1}
                  onClick={() => onDropdownStateChanged('closed')}
                />
                <Surface
                  className="foldout"
                  style={{
                    width: 'min(280px,55vw)',
                    height: 'auto',
                    maxHeight: '100%',
                  }}
                  tabIndex={-1}
                  onKeyDown={event =>
                    dismissFoldout(event, () =>
                      onDropdownStateChanged('closed')
                    )
                  }
                >
                  {renderForcePush()}
                </Surface>
              </div>
            </FocusTrap>
          )}
          {pushButton}
          <div className="toolbar-button toolbar-dropdown-arrow-button">
            <Button
              variant="ghost"
              onPress={() =>
                onDropdownStateChanged(isDropdownOpen ? 'closed' : 'open')
              }
              {...controlAttributes({
                expanded: isDropdownOpen,
                haspopup: true,
              })}
            >
              <span className="sr-only">推送选项</span>
              <Octicon
                className="dropdownArrow"
                symbol={
                  isDropdownOpen ? octicons.triangleUp : octicons.triangleDown
                }
              />
            </Button>
          </div>
        </div>
      ) : (
        pushButton
      )}
      <AriaLiveContainer message={message} />
    </>
  )
}

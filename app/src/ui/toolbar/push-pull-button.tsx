import { Button, Flex, Progress, Spin } from 'antd'
import { ActionButton } from './action-button'
import { desktopToken as token } from '../lib/antd-theme'
import {
  positionFoldout,
  dismissFoldout,
  foldoutFocusOptions,
} from '../window/foldout'
import { FocusTrap } from 'focus-trap-react'
import { Octicon, OcticonSymbol } from '../octicons'
import classNames from 'classnames'
import * as React from 'react'
import { IRepositoryState } from '../../lib/app-state'
import { formatCompactNumber, formatNumber } from '../../lib/format-number'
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
  readonly compact: boolean
  readonly shouldNudge: boolean
  readonly isDropdownOpen: boolean
  readonly askForConfirmationOnForcePush: boolean
  readonly enableFocusTrap: boolean
  readonly onDropdownStateChanged: (state: DropdownState) => void
}

const actionLabels = { fetch: '获取', pull: '拉取', push: '推送' }
type NetworkAction = keyof typeof actionLabels

const pushOptionsWidth = token.size + token.lineWidthBold

export function PushPullButtons({
  repository,
  repositoryState,
  dispatcher,
  compact,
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
    pushPullFetchProgress: progress,
    remote,
    tagsToPush,
  } = repositoryState
  const { tip } = branchesState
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

  const syncButtonWidth =
    token.controlHeightLG + (compact ? token.paddingXS : token.paddingSM)

  function networkButton(
    name: NetworkAction,
    icon: OcticonSymbol,
    onClick: () => void,
    disabled: boolean,
    count = 0
  ) {
    const running = progress !== null && (active ?? 'fetch') === name
    const label = actionLabels[name]
    return (
      <ActionButton
        label={label}
        compact={compact}
        disabled={disabled}
        title={count > 0 ? `${label} ${formatNumber(count)}` : undefined}
        onClick={onClick}
        style={
          name === 'fetch'
            ? undefined
            : { flex: 'none', width: syncButtonWidth, paddingInline: 0 }
        }
        icon={
          <Flex
            className="toolbar-network-icon"
            align="center"
            justify="center"
            gap={token.lineWidthBold}
            style={{
              height: token.fontSizeLG,
              color: count > 0 && !disabled ? token.colorPrimary : undefined,
              pointerEvents: 'none',
            }}
          >
            {running ? (
              <Spin size="small" />
            ) : (
              <Octicon symbol={icon} height={token.fontSizeLG} />
            )}
            {count > 0 && (
              <span
                className="toolbar-network-count"
                style={{
                  fontSize: token.fontSizeSM,
                  fontWeight: token.fontWeightStrong,
                  fontVariantNumeric: 'tabular-nums',
                  lineHeight: 1,
                }}
              >
                {formatCompactNumber(count)}
              </span>
            )}
          </Flex>
        }
        className={classNames(`toolbar-${name}-action`, {
          'nudge-arrow nudge-arrow-up':
            name === 'push' && shouldNudge && !upstream,
        })}
      >
        {running && progress.value !== undefined && (
          <Progress
            style={{
              position: 'absolute',
              insetInline: 0,
              bottom: 0,
              lineHeight: 0,
            }}
            percent={progress.value * 100}
            showInfo={false}
            size={{ height: token.lineWidthBold }}
          />
        )}
      </ActionButton>
    )
  }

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

  const pushButton = networkButton(
    'push',
    octicons.arrowUp,
    push,
    !canPush,
    (aheadBehind?.ahead ?? 0) + (tagsToPush?.length ?? 0)
  )
  return (
    <>
      {networkButton('fetch', syncClockwise, fetch, busy || remote === null)}
      {networkButton(
        'pull',
        octicons.arrowDown,
        pull,
        busy || !upstream || remote === null,
        aheadBehind?.behind
      )}
      {/* Keep the divider and neighbouring actions still when the branch diverges. */}
      <Flex
        align="center"
        className={classNames(
          'toolbar-dropdown multi-option-style push-pull-toolbar-menu',
          isDropdownOpen ? 'open' : 'closed'
        )}
        style={{ width: syncButtonWidth + pushOptionsWidth }}
      >
        {showForcePush && isDropdownOpen && (
          <FocusTrap
            active={enableFocusTrap}
            focusTrapOptions={foldoutFocusOptions}
          >
            <div
              className="push-pull-dropdown-container"
              id="foldout-container"
              ref={positionFoldout}
            >
              <div
                className="overlay push-pull-dropdown-overlay"
                tabIndex={-1}
                onClick={() => onDropdownStateChanged('closed')}
              />
              <div
                className="foldout push-pull-dropdown-panel"
                style={{
                  width: 'min(280px,55vw)',
                  height: 'auto',
                  maxHeight: '100%',
                }}
                tabIndex={-1}
                onKeyDown={event =>
                  dismissFoldout(event, () => onDropdownStateChanged('closed'))
                }
              >
                {renderForcePush()}
              </div>
            </div>
          </FocusTrap>
        )}
        {pushButton}
        {showForcePush && (
          <Button
            className="toolbar-push-options"
            title="推送选项"
            type="text"
            size="small"
            style={{
              paddingInline: 0,
              width: pushOptionsWidth,
              height: 'auto',
              alignSelf: 'stretch',
            }}
            onClick={() =>
              onDropdownStateChanged(isDropdownOpen ? 'closed' : 'open')
            }
          >
            <span className="sr-only">推送选项</span>
            <Octicon
              className="dropdownArrow"
              height={token.fontSize}
              symbol={
                isDropdownOpen ? octicons.triangleUp : octicons.triangleDown
              }
            />
          </Button>
        )}
      </Flex>
      <AriaLiveContainer message={message} />
    </>
  )
}

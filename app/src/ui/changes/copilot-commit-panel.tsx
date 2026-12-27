import { Alert } from '../lib/antd-ui/alert'
import { Button as HeroButton } from '../lib/antd-ui/button'
import * as React from 'react'
import classNames from 'classnames'
import {
  CopilotAnimation,
  CopilotAnimationKind,
} from '../copilot-animation/copilot-animation'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'
import { AriaLiveContainer } from '../accessibility/aria-live-container'
import { AssistedCommitRunState } from '../../models/assisted-commit-run'

import { assertNever } from '../../lib/fatal-error'

/** The one-shot animations the mascot plays in response to the user. */
type CopilotReaction = 'celebrate' | 'tickle' | 'jump-wiggle'

/** How many clicks in a row it takes to make Copilot celebrate. */
const ClicksToCelebrate = 5

/** How long (in milliseconds) between clicks for them to count as a streak. */
const ClickStreakTimeout = 800

/** The number of sparkles in a burst. */
const SparkleCount = 6

interface ICopilotCommitPanelProps {
  /** The number of files selected to be committed. */
  readonly filesSelectedCount: number

  /** Whether Copilot is busy working on the commits. */
  readonly isWorking: boolean

  /** Whether an empty commit may be created when no files are selected. */
  readonly allowEmptyCommit?: boolean
  readonly runState?: AssistedCommitRunState
  readonly onCancel?: () => void
  readonly onRetryRecovery?: () => void
  readonly onDismissError?: () => void
  readonly onErrorDetails?: () => void

  /** Optional controls rendered in the panel's reserved top area. */
  readonly children?: React.ReactNode
}

interface ICopilotCommitPanelState {
  /** The one-shot animation currently playing, if any. */
  readonly reaction: CopilotReaction | null

  /**
   * Whether the thinking animation is playing. This lags behind `isWorking`
   * so the animation can play its ending phase once Copilot is done.
   */
  readonly isThinking: boolean

  /** Incremented to (re)start a sparkle burst. */
  readonly sparkleBurst: number
}

/**
 * The panel shown in place of the commit summary and description fields when
 * the user commits with Copilot.
 *
 * Copilot sits in the middle of the panel, follows the mouse around, gets
 * ticklish when hovered, and jumps when clicked. Click it enough times and it
 * will celebrate.
 */
export class CopilotCommitPanel extends React.Component<
  ICopilotCommitPanelProps,
  ICopilotCommitPanelState
> {
  public static getDerivedStateFromProps(
    props: ICopilotCommitPanelProps,
    state: ICopilotCommitPanelState
  ): Partial<ICopilotCommitPanelState> | null {
    return props.isWorking && !state.isThinking
      ? { isThinking: true, reaction: null }
      : null
  }

  private panelRef = React.createRef<HTMLDivElement>()
  private headRef = React.createRef<HTMLButtonElement>()
  private pointerFrameId: number | null = null
  private lastPointer: { readonly x: number; readonly y: number } | null = null
  private clickTimestamps: ReadonlyArray<number> = []

  public constructor(props: ICopilotCommitPanelProps) {
    super(props)

    this.state = {
      // Make an entrance!
      reaction: 'celebrate',
      isThinking: props.isWorking,
      sparkleBurst: 1,
    }
  }

  public componentWillUnmount() {
    if (this.pointerFrameId !== null) {
      cancelAnimationFrame(this.pointerFrameId)
    }
  }

  private onMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    this.lastPointer = { x: event.clientX, y: event.clientY }

    if (this.pointerFrameId === null) {
      this.pointerFrameId = requestAnimationFrame(this.updatePointer)
    }
  }

  private onMouseLeave = () => {
    this.lastPointer = null

    if (this.pointerFrameId === null) {
      this.pointerFrameId = requestAnimationFrame(this.updatePointer)
    }
  }

  /**
   * Update the CSS custom properties that make Copilot look at the pointer
   * and the glow follow it. This is done outside of React's render cycle so
   * that moving the mouse doesn't cause re-renders.
   */
  private updatePointer = () => {
    this.pointerFrameId = null

    const panel = this.panelRef.current
    const head = this.headRef.current
    if (panel === null || head === null) {
      return
    }

    const pointer = this.lastPointer
    if (pointer === null) {
      panel.style.setProperty('--look-x', '0')
      panel.style.setProperty('--look-y', '0')
      panel.classList.remove('pointer-inside')
      return
    }

    const panelRect = panel.getBoundingClientRect()
    const headRect = head.getBoundingClientRect()
    const headX = headRect.left + headRect.width / 2
    const headY = headRect.top + headRect.height / 2

    const lookX = clamp((pointer.x - headX) / (panelRect.width / 2), -1, 1)
    const lookY = clamp((pointer.y - headY) / (panelRect.height / 2), -1, 1)

    panel.style.setProperty('--look-x', lookX.toFixed(3))
    panel.style.setProperty('--look-y', lookY.toFixed(3))
    panel.style.setProperty('--pointer-x', `${pointer.x - panelRect.left}px`)
    panel.style.setProperty('--pointer-y', `${pointer.y - panelRect.top}px`)
    panel.classList.add('pointer-inside')
  }

  private onHeadMouseEnter = () => {
    if (this.state.reaction === null && !this.state.isThinking) {
      this.setState({ reaction: 'tickle' })
    }
  }

  private onHeadClick = () => {
    if (this.state.isThinking) {
      return
    }

    const now = Date.now()
    const lastClick = this.clickTimestamps.at(-1)
    const isStreak =
      lastClick !== undefined && now - lastClick < ClickStreakTimeout
    this.clickTimestamps = isStreak ? [...this.clickTimestamps, now] : [now]

    if (this.clickTimestamps.length >= ClicksToCelebrate) {
      this.clickTimestamps = []
      this.setState(state => ({
        reaction: 'celebrate',
        sparkleBurst: state.sparkleBurst + 1,
      }))
    } else if (this.state.reaction !== 'celebrate') {
      this.setState({ reaction: 'jump-wiggle' })
    }
  }

  private onAnimationEnd = () => {
    if (this.state.isThinking && !this.props.isWorking) {
      this.setState({ isThinking: false })
    } else {
      this.setState({ reaction: null })
    }
  }

  private getAnimation(): CopilotAnimationKind {
    const { isThinking, reaction } = this.state
    return isThinking ? 'thinking' : (reaction ?? 'idle')
  }

  private renderSparkles() {
    const { sparkleBurst } = this.state
    const sparkles = new Array<React.JSX.Element>()

    for (let i = 0; i < SparkleCount; i++) {
      sparkles.push(
        <span key={i} className={`sparkle sparkle-${i}`}>
          <Octicon symbol={octicons.sparkleFill} />
        </span>
      )
    }

    // Changing the key restarts the burst's CSS animations
    return (
      <div className="sparkles" key={sparkleBurst} aria-hidden>
        {sparkles}
      </div>
    )
  }

  private renderCaption() {
    const { isWorking, filesSelectedCount, allowEmptyCommit } = this.props
    const state = this.props.runState
    if (state?.kind === 'error') {
      return (
        <Alert status="danger" className="assisted-commit-error" role="alert">
          <div className="title">提交流程已停止</div>
          <div className="description">
            {state.retry === 'recovery'
              ? '需要先处理恢复操作，然后才能继续。'
              : state.retry === 'refresh'
                ? '请先刷新仓库，然后继续。'
                : '打开详情查看更多信息。'}
          </div>
          {state.settling && (
            <div className="description">正在完成仓库刷新…</div>
          )}
          {state.selectionNeedsReview && (
            <div className="description">
              部分已选更改的位置或内容发生了变化。请检查并重新选择。
            </div>
          )}
          <div className="assisted-commit-actions">
            {state.retry !== null &&
              this.props.onRetryRecovery !== undefined && (
                <HeroButton
                  variant="secondary"
                  className="button-component"
                  isDisabled={state.settling}
                  onClick={this.props.onRetryRecovery}
                >
                  {state.retry === 'recovery' ? '重试回滚' : '重试刷新'}
                </HeroButton>
              )}
            {state.retry === null &&
              this.props.onDismissError !== undefined && (
                <HeroButton
                  variant="secondary"
                  className="button-component"
                  isDisabled={state.settling}
                  onClick={this.props.onDismissError}
                >
                  忽略
                </HeroButton>
              )}
            {this.props.onErrorDetails !== undefined && (
              <HeroButton
                variant="secondary"
                className="button-component"
                onClick={this.props.onErrorDetails}
              >
                详情
              </HeroButton>
            )}
          </div>
        </Alert>
      )
    }
    if (state !== undefined && state.kind !== 'idle') {
      return (
        <>
          <div className="title working">{getRunStatus(state)}</div>
          {state.kind === 'committing' && (
            <div className="description commit-title">{state.title}</div>
          )}
          {this.props.onCancel !== undefined && (
            <div className="assisted-commit-actions">
              <HeroButton
                variant="secondary"
                className="button-component"
                isDisabled={
                  state.kind === 'rolling-back' ||
                  state.kind === 'refreshing' ||
                  state.kind === 'closing'
                }
                onClick={this.props.onCancel}
              >
                取消
              </HeroButton>
            </div>
          )}
        </>
      )
    }

    if (isWorking) {
      return (
        <>
          <div className="title working">Copilot 正在处理…</div>
          <div className="description">
            正在将更改整理为一个或多个提交，并为每个提交撰写说明。
          </div>
        </>
      )
    }

    if (filesSelectedCount === 0 && allowEmptyCommit) {
      return (
        <>
          <div className="title">创建空提交</div>
          <div className="description">
            创建一个不包含文件更改且不经过 Copilot 分析的提交。
          </div>
        </>
      )
    }

    const description =
      filesSelectedCount === 0
        ? '选择要提交的更改，Copilot 会将它们整理为一个或多个提交，并为每个提交撰写说明。'
        : `Copilot 会将已选的 ${filesSelectedCount} 个文件整理为一个或多个提交，并为每个提交撰写说明。`

    return (
      <>
        <div className="title">让 Copilot 帮你撰写提交说明</div>
        <div className="description">{description}</div>
      </>
    )
  }

  public render() {
    const animation = this.getAnimation()
    const { isThinking } = this.state
    const className = classNames('copilot-commit-panel', {
      working: this.props.isWorking,
      'with-options': React.Children.count(this.props.children) > 0,
    })
    const headClassName = classNames('copilot-head', `reaction-${animation}`)

    return (
      <div
        className={className}
        ref={this.panelRef}
        onMouseMove={this.onMouseMove}
        onMouseLeave={this.onMouseLeave}
      >
        <div className="glow" />
        {this.props.children}
        <div className="copilot-stage">
          {this.renderSparkles()}
          <HeroButton
            variant="ghost"
            size="sm"
            type="button"
            className={headClassName}
            ref={this.headRef}
            aria-label="播放 Copilot 动画"
            aria-disabled={isThinking}
            onMouseEnter={this.onHeadMouseEnter}
            onClick={this.onHeadClick}
          >
            <CopilotAnimation
              animation={animation}
              loop={
                animation === 'idle' || (isThinking && this.props.isWorking)
              }
              size={48}
              onAnimationEnd={this.onAnimationEnd}
            />
          </HeroButton>
          <div className="copilot-shadow" aria-hidden />
        </div>
        <div className="caption">{this.renderCaption()}</div>
        <AriaLiveContainer
          message={
            this.props.runState?.kind === 'error'
              ? null
              : this.props.runState !== undefined &&
                  this.props.runState.kind !== 'idle'
                ? getRunStatus(this.props.runState)
                : this.props.isWorking
                  ? 'Copilot 正在将更改整理为一个或多个提交'
                  : null
          }
        />
      </div>
    )
  }
}

function getRunStatus(
  state: Exclude<AssistedCommitRunState, { readonly kind: 'idle' }>
): string {
  if (
    state.kind !== 'error' &&
    state.kind !== 'rolling-back' &&
    state.kind !== 'refreshing' &&
    state.kind !== 'closing' &&
    state.cancelRequested
  ) {
    return '正在取消提交流程…'
  }
  switch (state.kind) {
    case 'awaiting-consent':
      return '等待你确认'
    case 'preparing':
      return '正在准备已选更改…'
    case 'capturing':
      return '正在固定已选更改…'
    case 'analyzing':
      return '正在规划已选更改…'
    case 'summarizing-selection':
      return '正在为所有已选更改撰写提交说明…'
    case 'validating':
      return '正在检查完整的提交计划…'
    case 'committing':
      return `正在创建第 ${state.index + 1}/${state.total} 个提交：${
        state.title
      }`
    case 'rolling-back':
      return '正在撤销本次流程创建的提交…'
    case 'refreshing':
      return '正在刷新已选更改…'
    case 'closing':
      return '正在完成本地提交…'
    case 'finishing':
      return '正在刷新本地提交…'
    case 'error':
      return `提交流程已停止：${state.error.message}`
    default:
      return assertNever(state, 'Unknown assisted commit run state')
  }
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

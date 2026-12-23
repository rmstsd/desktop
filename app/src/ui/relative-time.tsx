import { Tooltip } from '@heroui/react/tooltip'
import * as React from 'react'

import { formatDate } from '../lib/format-date'
import { formatRelative } from '../lib/format-relative'

interface IRelativeTimeProps {
  /**
   * The date instance that will be used for calculating
   * the relative time elapsed
   */
  readonly date: Date

  /**
   * Set to false to display a compact absolute date for timestamps at least
   * one week in the past.
   */
  readonly onlyRelative?: boolean

  readonly className?: string

  /** Whether to show a tooltip with the absolute date on hover - Default = true */
  readonly tooltip?: boolean
}

interface IRelativeTimeState {
  readonly absoluteText: string
  readonly relativeText: string
}

const SECOND = 1000
const MINUTE = SECOND * 60
const HOUR = MINUTE * 60
const DAY = HOUR * 24

// The maximum value that can be used in setInterval or
// setTimeout without it overflowing (2 ^ 31 - 1). See
//  http://stackoverflow.com/a/16314807
const MAX_INTERVAL = 2147483647

type RelativeTimeInfo = {
  absoluteText: string
  relativeText: string
  duration?: number
}

export function getRelativeTimeInfoFromDate(
  then: Date,
  onlyRelative: boolean = true
): RelativeTimeInfo {
  const diff = then.getTime() - Date.now()
  const duration = Math.abs(diff)

  const absoluteText = formatDate(then)

  // Future date, let's just show as absolute and reschedule. If it's less
  // than a minute into the future we'll treat it as 'just now'.
  if (diff > 0 && duration > MINUTE) {
    return {
      absoluteText,
      relativeText: absoluteText,
      duration,
    }
  } else if (duration < MINUTE) {
    return {
      absoluteText,
      relativeText: '刚刚',
      duration: MINUTE - duration,
    }
  }

  const relativeText = formatRelative(diff, 'zh-CN').replace(/^(\d+)/, '$1 ')
  if (duration < HOUR) {
    return { absoluteText, relativeText, duration: MINUTE }
  } else if (duration < DAY) {
    return { absoluteText, relativeText, duration: HOUR }
  } else if (duration < 7 * DAY) {
    return { absoluteText, relativeText, duration: 6 * HOUR }
  } else {
    if (onlyRelative) {
      return { absoluteText, relativeText, duration: 6 * HOUR }
    } else {
      // More than a week ago, just the date will suffice
      return {
        absoluteText,
        relativeText: formatDate(then, { time: false }),
      }
    }
  }
}

/**
 * An auto-updating component rendering a relative time in human readable form.
 *
 * Examples include '刚刚', '4 分钟前', and '3 天前'.
 *
 * This component will automatically re-render when the relative time
 * changes by scheduling state changes at reasonable intervals.
 */
export class RelativeTime extends React.Component<
  IRelativeTimeProps,
  IRelativeTimeState
> {
  private timer: number | null = null

  public constructor(props: IRelativeTimeProps) {
    super(props)
    this.state = { absoluteText: '', relativeText: '' }
  }

  private clearTimer() {
    if (this.timer) {
      window.clearTimeout(this.timer)
      this.timer = null
    }
  }

  private updateAndSchedule(
    absoluteText: string,
    relativeText: string,
    timeout: number
  ) {
    this.clearTimer()
    this.timer = window.setTimeout(
      this.updateFromScheduler,
      Math.min(timeout, MAX_INTERVAL)
    )
    this.setState({ absoluteText, relativeText })
  }

  private updateWithDate(then: Date) {
    const { onlyRelative } = this.props

    const { absoluteText, relativeText, duration } =
      getRelativeTimeInfoFromDate(then, onlyRelative)

    if (duration !== undefined) {
      this.updateAndSchedule(absoluteText, relativeText, duration)
    } else {
      this.setState({ absoluteText, relativeText })
    }
  }

  private readonly updateFromScheduler = () => {
    this.updateWithDate(this.props.date)
  }

  public componentWillReceiveProps(nextProps: IRelativeTimeProps) {
    if (this.props.date !== nextProps.date) {
      this.updateWithDate(nextProps.date)
    }
  }

  public componentWillMount() {
    this.updateWithDate(this.props.date)
  }

  public componentWillUnmount() {
    this.clearTimer()
  }

  public shouldComponentUpdate(
    nextProps: IRelativeTimeProps,
    nextState: IRelativeTimeState
  ) {
    return (
      nextProps.date !== this.props.date ||
      nextState.absoluteText !== this.state.absoluteText ||
      nextState.relativeText !== this.state.relativeText
    )
  }

  public render() {
    if (this.props.tooltip === false) {
      return (
        <span className={this.props.className}>{this.state.relativeText}</span>
      )
    }

    return (
      <Tooltip delay={400} isDisabled={!this.state.absoluteText}>
        <Tooltip.Trigger
          role="presentation"
          tabIndex={-1}
          className={this.props.className}
          render={props => <span {...props} />}
        >
          {this.state.relativeText}
        </Tooltip.Trigger>
        <Tooltip.Content>
          <div className="tooltip-content">{this.state.absoluteText}</div>
        </Tooltip.Content>
      </Tooltip>
    )
  }
}

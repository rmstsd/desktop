import * as React from 'react'
import { Progress } from 'antd'
import type { ReactNode } from 'react'

export function ProgressBarTrack({ children }: { children?: ReactNode; [key: string]: any }) {
  return <>{children}</>
}

export function ProgressBarFill(props: Record<string, any>) {
  return null
}

export function ProgressBar(props: Record<string, any>) {
  const { value, maxValue, isIndeterminate, children, className, ...rest } = props
  const max = maxValue ?? 100
  const percent = isIndeterminate
    ? 50
    : Math.min(100, Math.max(0, ((value ?? 0) / max) * 100))

  return (
    <Progress
      className={className}
      percent={percent}
      showInfo={false}
      status={isIndeterminate ? 'active' : 'normal'}
      size="small"
    />
  )
}

ProgressBar.Track = ProgressBarTrack
ProgressBar.Fill = ProgressBarFill

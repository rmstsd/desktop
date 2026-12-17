import * as React from 'react'
import { SuccessBanner } from './success-banner'

export function SuccessfulRebase({
  baseBranch,
  targetBranch,
  onDismissed,
}: {
  readonly baseBranch?: string
  readonly targetBranch: string
  readonly onDismissed: () => void
}) {
  const message =
    baseBranch !== undefined ? (
      <span>
        已将 <strong>{targetBranch}</strong> 变基到{' '}
        <strong>{baseBranch}</strong>。
      </span>
    ) : (
      <span>
        <strong>{targetBranch}</strong> 已完成变基。
      </span>
    )

  return (
    <SuccessBanner timeout={5000} onDismissed={onDismissed}>
      <div className="banner-message">{message}</div>
    </SuccessBanner>
  )
}

import * as React from 'react'
import { IAPIWorkflowJobStep } from '../../lib/api'
import { isFailure } from '../../lib/ci-checks/ci-checks'
import { List } from '../lib/list'
import {
  CICheckRunActionsJobStepListItem,
  jobStepHeight,
} from './ci-check-run-actions-job-step-item'

interface ICICheckRunActionsJobStepListsProps {
  readonly steps: ReadonlyArray<IAPIWorkflowJobStep>
  readonly onViewJobStep: (step: IAPIWorkflowJobStep) => void
}

/** Standalone job steps in the pull request's failed checks dialog. */
export function CICheckRunActionsJobStepList({
  steps,
  onViewJobStep,
}: ICICheckRunActionsJobStepListsProps) {
  const firstFailure = steps.findIndex(isFailure)
  const [focused, setFocused] = React.useState<number>()
  const selected =
    focused !== undefined && focused < steps.length ? focused : firstFailure

  return (
    <div
      className="ci-check-run-job-steps-list"
      style={{
        height: Math.min(steps.length, 6) * jobStepHeight,
        overflow: 'hidden',
      }}
    >
      <List
        role="list"
        rowCount={steps.length}
        rowHeight={jobStepHeight}
        selectedRows={selected < 0 ? [] : [selected]}
        scrollToRow={Math.max(0, firstFailure)}
        onSelectedRowChanged={setFocused}
        onRowFocus={setFocused}
        onRowClick={(index, source) => {
          if (source.kind === 'keyboard') {
            onViewJobStep(steps[index])
          }
        }}
        rowRenderer={index => (
          <CICheckRunActionsJobStepListItem
            step={steps[index]}
            onViewJobStepExternally={onViewJobStep}
          />
        )}
      />
    </div>
  )
}

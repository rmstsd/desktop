import * as React from 'react'
import { Button, Flex, Tooltip, Typography } from 'antd'
import { IAPIWorkflowJobStep } from '../../lib/api'
import {
  getCheckRunConclusionAdjective,
  getFormattedCheckRunDuration,
  getFormattedCheckRunLongDuration,
} from '../../lib/ci-checks/ci-checks'
import { desktopToken as token } from '../lib/antd-theme'
import { Octicon } from '../octicons'
import { linkExternal } from '../octicons/octicons.generated'
import {
  getClassNameForCheck,
  getSymbolForLogStep,
} from '../branches/ci-status'

interface ICICheckRunActionsJobStepListItemProps {
  readonly step: IAPIWorkflowJobStep
  readonly onViewJobStepExternally: (step: IAPIWorkflowJobStep) => void
}

export const jobStepHeight = token.controlHeight + token.paddingXXS

export function CICheckRunActionsJobStepListItem({
  step,
  onViewJobStepExternally,
}: ICICheckRunActionsJobStepListItemProps) {
  const label = `在 GitHub 上查看 ${step.name}`
  return (
    <Flex
      className="ci-check-run-job-step"
      align="center"
      gap={token.marginXS}
      style={{ width: '100%', paddingInline: token.paddingSM }}
    >
      <Octicon
        className={`ci-status ci-status-${getClassNameForCheck(step)}`}
        symbol={getSymbolForLogStep(step)}
        title={getCheckRunConclusionAdjective(step.conclusion)}
      />
      <Typography.Text
        className="job-step-name"
        ellipsis={{ tooltip: step.name }}
        style={{ minWidth: 0, flex: 1 }}
      >
        {step.name}
      </Typography.Text>
      <Typography.Text
        type="secondary"
        className="job-step-duration"
        title={getFormattedCheckRunLongDuration(step)}
      >
        {getFormattedCheckRunDuration(step)}
      </Typography.Text>
      <Tooltip title={label}>
        <Button
          type="text"
          size="small"
          className="view-check-externally"
          onClick={() => onViewJobStepExternally(step)}
          icon={<Octicon symbol={linkExternal} />}
          title={label}
        />
      </Tooltip>
    </Flex>
  )
}

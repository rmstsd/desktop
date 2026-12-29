import * as React from 'react'
import { Button, Flex, Tooltip, Typography } from 'antd'
import { IRefCheck } from '../../lib/ci-checks/ci-checks'
import { desktopToken as token } from '../lib/antd-theme'
import { Octicon } from '../octicons'
import { linkExternal, sync } from '../octicons/octicons.generated'
import { getCombinedStatusSummary } from './ci-check-run-popover'

interface ICICheckRunStepListHeaderProps {
  readonly checkRun: IRefCheck
  readonly onViewCheckExternally: () => void
  readonly onRerunJob?: (check: IRefCheck) => void
}

export function CICheckRunStepListHeader({
  checkRun,
  onRerunJob,
  onViewCheckExternally,
}: ICICheckRunStepListHeaderProps) {
  if (checkRun.actionJobSteps === undefined) {
    return null
  }

  const summary = getCombinedStatusSummary(checkRun.actionJobSteps, 'step')
  const rerun = `重新运行 ${checkRun.name}`
  const open = `在 GitHub 上查看 ${checkRun.name}`

  return (
    <Flex
      className="ci-check-run-steps-header"
      align="center"
      gap={token.marginXXS}
    >
      <Typography.Text
        strong
        ellipsis={{ tooltip: summary }}
        style={{ flex: 1, minWidth: 0 }}
      >
        {summary}
      </Typography.Text>
      {onRerunJob && (
        <Tooltip title={rerun}>
          <Button
            type="text"
            size="small"
            className="job-rerun"
            onClick={() => onRerunJob(checkRun)}
            icon={<Octicon symbol={sync} />}
            title={rerun}
          />
        </Tooltip>
      )}
      <Tooltip title={open}>
        <Button
          type="text"
          size="small"
          className="view-check-externally"
          onClick={onViewCheckExternally}
          icon={<Octicon symbol={linkExternal} />}
          title={open}
        />
      </Tooltip>
    </Flex>
  )
}

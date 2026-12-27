import { Button } from '../lib/antd-ui/button'
import { controlAttributes } from '../lib/aria-types'
import { Tooltip } from '../lib/antd-ui/tooltip'
import * as React from 'react'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'

import { getCombinedStatusSummary } from './ci-check-run-popover'
import { IRefCheck } from '../../lib/ci-checks/ci-checks'

interface ICICheckRunStepListHeaderProps {
  /** The check run to display **/
  readonly checkRun: IRefCheck

  /** Callback to opens check runs target url (maybe GitHub, maybe third party) */
  readonly onViewCheckExternally: () => void

  /** Callback to rerun a job*/
  readonly onRerunJob?: (check: IRefCheck) => void
}

/** The CI check no step view. */
export class CICheckRunStepListHeader extends React.PureComponent<ICICheckRunStepListHeaderProps> {
  private onRerunJob = () => {
    const { onRerunJob, checkRun } = this.props
    onRerunJob?.(checkRun)
  }

  private renderJobRerun = (): React.JSX.Element | null => {
    const { checkRun, onRerunJob } = this.props

    if (onRerunJob === undefined) {
      return null
    }

    const tooltip = `重新运行 ${checkRun.name}`
    return (
      <Tooltip delay={400} isDisabled={!tooltip}>
        <Button
          variant="secondary"
          className="button-component job-rerun"
          onClick={this.onRerunJob}
          {...controlAttributes({ label: tooltip })}
        >
          <Octicon symbol={octicons.sync} />
        </Button>
        <Tooltip.Content>{tooltip}</Tooltip.Content>
      </Tooltip>
    )
  }

  private renderLinkExternal = (): React.JSX.Element | null => {
    const { onViewCheckExternally, checkRun } = this.props

    if (onViewCheckExternally === undefined) {
      return null
    }

    const label = `在 GitHub 上查看 ${checkRun.name}`
    return (
      <Tooltip delay={400}>
        <Button
          variant="secondary"
          className="button-component view-check-externally"
          onClick={this.props.onViewCheckExternally}
          render={props => <button {...props} role="link" />}
          {...controlAttributes({ label: label })}
        >
          <Octicon symbol={octicons.linkExternal} />
        </Button>
        <Tooltip.Content>{label}</Tooltip.Content>
      </Tooltip>
    )
  }

  public render() {
    const { actionJobSteps } = this.props.checkRun

    if (actionJobSteps === undefined) {
      return null
    }

    return (
      <div className="ci-check-run-steps-header">
        <h4>{getCombinedStatusSummary(actionJobSteps, 'step')}</h4>
        {this.renderJobRerun()}
        {this.renderLinkExternal()}
      </div>
    )
  }
}

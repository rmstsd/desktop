import { whenClipped } from '../lib/when-clipped'
import { Button } from '../lib/antd-ui/button'
import { controlAttributes } from '../lib/aria-types'
import { Tooltip } from '../lib/antd-ui/tooltip'
import * as React from 'react'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'
import classNames from 'classnames'
import {
  getClassNameForCheck,
  getSymbolForLogStep,
} from '../branches/ci-status'
import { IAPIWorkflowJobStep } from '../../lib/api'
import {
  getCheckRunConclusionAdjective,
  getFormattedCheckRunDuration,
  getFormattedCheckRunLongDuration,
} from '../../lib/ci-checks/ci-checks'

interface ICICheckRunActionsJobStepListItemProps {
  readonly step: IAPIWorkflowJobStep
  readonly firstFailedStep: IAPIWorkflowJobStep | undefined

  /** Callback to open a job steps link on dotcom*/
  readonly onViewJobStepExternally: (step: IAPIWorkflowJobStep) => void
}

export class CICheckRunActionsJobStepListItem extends React.PureComponent<ICICheckRunActionsJobStepListItemProps> {
  private onViewJobStepExternally = () => {
    this.props.onViewJobStepExternally(this.props.step)
  }

  private onStepHeaderRef = (step: IAPIWorkflowJobStep) => {
    return (stepHeaderRef: HTMLLIElement | null) => {
      if (
        this.props.firstFailedStep !== undefined &&
        step.number === this.props.firstFailedStep.number &&
        stepHeaderRef !== null
      ) {
        stepHeaderRef.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
    }
  }

  public render() {
    const { step } = this.props
    return (
      <li
        className="ci-check-run-job-step"
        ref={this.onStepHeaderRef(step)}
        aria-label={`${step.name}，${getFormattedCheckRunLongDuration(
          step
        )}，${getCheckRunConclusionAdjective(step.conclusion)}`}
      >
        <div className="job-step-status-symbol">
          <Octicon
            className={classNames(
              'ci-status',
              `ci-status-${getClassNameForCheck(step)}`
            )}
            symbol={getSymbolForLogStep(step)}
          />
        </div>

        <Tooltip delay={400} isDisabled={!step.name}>
          <Tooltip.Trigger
            role="presentation"
            tabIndex={-1}
            className="job-step-name"
            render={props => (
              <span
                {...props}
                onMouseEnter={whenClipped(props.onMouseEnter)}
                onPointerEnter={whenClipped(props.onPointerEnter)}
                onFocus={whenClipped(props.onFocus)}
              />
            )}
          >
            {step.name}
          </Tooltip.Trigger>
          <Tooltip.Content placement="top">
            <div className="tooltip-content">{step.name}</div>
          </Tooltip.Content>
        </Tooltip>

        <div className="job-step-duration">
          {getFormattedCheckRunDuration(step)}
        </div>
        <Tooltip delay={400} isDisabled={!`在 GitHub 上查看 ${step.name}`}>
          <Button
            variant="secondary"
            className="button-component view-check-externally"
            onClick={this.onViewJobStepExternally}
            render={props => <button {...props} role="link" />}
            {...controlAttributes({ label: `在 GitHub 上查看 ${step.name}` })}
          >
            <Octicon symbol={octicons.linkExternal} />
          </Button>
          <Tooltip.Content>{`在 GitHub 上查看 ${step.name}`}</Tooltip.Content>
        </Tooltip>
      </li>
    )
  }
}

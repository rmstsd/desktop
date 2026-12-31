import { Collapse, Flex } from 'antd'
import * as React from 'react'
import {
  ValidTutorialStep,
  orderedTutorialSteps,
} from '../../models/tutorial-step'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'

interface ITutorialStepInstructionsProps {
  readonly children?: React.ReactNode

  /** Text displayed to summarize this step */
  readonly summaryText: string
  /** Used to find out if this step has been completed */
  readonly isComplete: (step: ValidTutorialStep) => boolean
  /** The step for this section */
  readonly sectionId: ValidTutorialStep
  /** Used to find out if this is the next step for the user to complete */
  readonly isNextStepTodo: (step: ValidTutorialStep) => boolean

  /** ID of the currently expanded tutorial step
   * (used to determine if this step is expanded)
   */
  readonly currentlyOpenSectionId: ValidTutorialStep | null

  /** Skip button (if possible for this step) */
  readonly skipLinkButton?: React.JSX.Element
  /** Handler to open and close section */
  readonly onSummaryClick: (id: ValidTutorialStep | null) => void
}

/** A step (summary and expandable description) in the tutorial side panel */
export class TutorialStepInstructions extends React.Component<ITutorialStepInstructionsProps> {
  public render() {
    return (
      <li key={this.props.sectionId}>
        <Collapse
          ghost
          activeKey={
            this.props.sectionId === this.props.currentlyOpenSectionId
              ? ['step']
              : []
          }
          onChange={keys => this.onExpandedChange(keys.length > 0)}
          items={[
            {
              key: 'step',
              label: this.renderSummary(),
              children: (
                <div className="contents tutorial-step-content">
                  {this.props.children}
                </div>
              ),
            },
          ]}
        />
      </li>
    )
  }

  private onExpandedChange = (expanded: boolean) => {
    this.props.onSummaryClick(expanded ? this.props.sectionId : null)
  }

  private renderSummary = () => {
    const shouldShowSkipLink =
      this.props.skipLinkButton !== undefined &&
      this.props.currentlyOpenSectionId === this.props.sectionId &&
      this.props.isNextStepTodo(this.props.sectionId)
    return (
      <Flex className="step-heading" align="center">
        {this.renderTutorialStepIcon()}
        <span className="summary-text">{this.props.summaryText}</span>

        {shouldShowSkipLink && this.props.skipLinkButton}
      </Flex>
    )
  }

  private renderTutorialStepIcon() {
    if (this.props.isComplete(this.props.sectionId)) {
      return (
        <span className="green-circle">
          <Octicon symbol={octicons.check} />
        </span>
      )
    }

    // ugh zero-indexing
    const stepNumber = orderedTutorialSteps.indexOf(this.props.sectionId) + 1
    return this.props.isNextStepTodo(this.props.sectionId) ? (
      <span className="blue-circle">{stepNumber}</span>
    ) : (
      <span className="empty-circle">{stepNumber}</span>
    )
  }
}

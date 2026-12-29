import { Popover } from '../lib/antd-ui/popover'
import { Button } from '../lib/antd-ui/button'
import { controlAttributes } from '../lib/aria-types'
import { Tooltip } from '../lib/antd-ui/tooltip'
import * as React from 'react'

import { type CopilotFeature } from '../../lib/stores/copilot-store'

import { type ICopilotModelPickerSelectionInfo } from '../lib/copilot-model-picker'

import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'

interface ICopilotModelSelectionInfoProps {
  readonly feature: CopilotFeature
  readonly selectionInfo: ICopilotModelPickerSelectionInfo
}

interface ICopilotModelSelectionInfoState {
  readonly showCostDetails: boolean
}

/**
 * This component renders information about a selected Copilot model,
 * including a summary and a button to show more detailed information
 * about the model and its associated credit costs. The detailed information
 * is displayed in a popover when the button is clicked.
 */
export class CopilotModelSelectionInfo extends React.Component<
  ICopilotModelSelectionInfoProps,
  ICopilotModelSelectionInfoState
> {
  private costDetailsButton: HTMLButtonElement | null = null

  public constructor(props: ICopilotModelSelectionInfoProps) {
    super(props)
    this.state = { showCostDetails: false }
  }

  private get costDetailsContentId() {
    return `copilot-model-cost-details-${this.props.feature}`
  }

  private get costDetailsHeaderId() {
    return `copilot-model-cost-details-header-${this.props.feature}`
  }

  private onCostDetailsButtonRef = (button: HTMLButtonElement | null) => {
    this.costDetailsButton = button
  }

  private onCostDetailsButtonClick = () => {
    this.setState(state => ({ showCostDetails: !state.showCostDetails }))
  }

  private onCostDetailsButtonKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>
  ) => {
    if (event.key !== 'Escape' || !this.state.showCostDetails) {
      return
    }

    event.preventDefault()
    event.stopPropagation()
    this.closeCostDetails()
  }

  private closeCostDetails = () => {
    this.setState({ showCostDetails: false })
  }

  private renderCostDetailsRow(label: string, value: string | null) {
    return (
      <div className="copilot-model-picker-cost-details-row">
        <dt>{label}</dt>
        <dd>{value ?? 'Unavailable'}</dd>
      </div>
    )
  }

  private renderCostDetailsPopover() {
    const { selectionInfo } = this.props
    const { tokenPriceDetails } = selectionInfo

    if (tokenPriceDetails === null) {
      return null
    }

    const hasModelDetails =
      selectionInfo.contextWindow !== null ||
      selectionInfo.reasoningEffortLevels !== null

    return (
      <Popover.Content
        isOpen
        triggerRef={{ current: this.costDetailsButton }}
        placement="bottom start"
        containerPadding={10}
        isNonModal
        onOpenChange={open => {
          if (!open) this.closeCostDetails()
        }}
        className="popover popover-component copilot-model-picker-cost-details-popover"
      >
        <Popover.Arrow />
        <div
          className="popover-content copilot-model-cost-popover"
          {...controlAttributes({ labelledby: this.costDetailsHeaderId })}
        >
          <div
            id={this.costDetailsContentId}
            className="copilot-model-picker-cost-details"
          >
            <div className="copilot-model-picker-cost-details-header">
              <h3 id={this.costDetailsHeaderId}>{selectionInfo.name}</h3>
              {selectionInfo.modelPickerCategory === null ? null : (
                <span>{selectionInfo.modelPickerCategory}</span>
              )}
            </div>

            {hasModelDetails ? (
              <dl className="copilot-model-picker-cost-details-section">
                {selectionInfo.contextWindow === null
                  ? null
                  : this.renderCostDetailsRow(
                      'Context',
                      selectionInfo.contextWindow
                    )}
                {selectionInfo.reasoningEffortLevels === null
                  ? null
                  : this.renderCostDetailsRow(
                      'Reasoning',
                      selectionInfo.reasoningEffortLevels
                    )}
              </dl>
            ) : null}

            <div className="copilot-model-picker-cost-details-section">
              <h4>AI credits per {tokenPriceDetails.batchSize} tokens</h4>
              <dl>
                {this.renderCostDetailsRow(
                  'Input',
                  tokenPriceDetails.inputPrice
                )}
                {this.renderCostDetailsRow(
                  'Cached input',
                  tokenPriceDetails.cachePrice
                )}
                {this.renderCostDetailsRow(
                  'Output',
                  tokenPriceDetails.outputPrice
                )}
              </dl>
            </div>
          </div>
        </div>
      </Popover.Content>
    )
  }

  public render() {
    const hasTokenPriceDetails =
      this.props.selectionInfo.tokenPriceDetails !== null
    const costDetailsContentId = this.state.showCostDetails
      ? this.costDetailsContentId
      : undefined

    return (
      <div className="copilot-model-picker-selection-info">
        {hasTokenPriceDetails ? (
          <Tooltip delay={400}>
            <Button
              variant="secondary"
              className="button-component copilot-model-picker-selection-info-button small-button"
              size="sm"
              ref={this.onCostDetailsButtonRef}
              onClick={this.onCostDetailsButtonClick}
              render={props => (
                <button
                  {...props}
                  onKeyDown={this.onCostDetailsButtonKeyDown}
                />
              )}
              {...controlAttributes({
                controls: costDetailsContentId,
                describedby: costDetailsContentId,
                expanded: this.state.showCostDetails,
                label: 'Show Copilot model credit costs',
              })}
            >
              <Octicon symbol={octicons.info} />
            </Button>
            <Tooltip.Content>Show credit costs</Tooltip.Content>
          </Tooltip>
        ) : null}
        <span>{this.props.selectionInfo.summary}</span>
        {this.state.showCostDetails && hasTokenPriceDetails
          ? this.renderCostDetailsPopover()
          : null}
      </div>
    )
  }
}

import { Button, Popover, Tooltip } from 'antd'
import { controlAttributes } from '../lib/aria-types'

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
        <dd>{value ?? '暂无数据'}</dd>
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
                    '上下文窗口',
                    selectionInfo.contextWindow
                  )}
              {selectionInfo.reasoningEffortLevels === null
                ? null
                : this.renderCostDetailsRow(
                    '推理强度',
                    selectionInfo.reasoningEffortLevels
                  )}
            </dl>
          ) : null}

          <div className="copilot-model-picker-cost-details-section">
            <h4>每 {tokenPriceDetails.batchSize} 个 token 消耗的 AI 积分</h4>
            <dl>
              {this.renderCostDetailsRow('输入', tokenPriceDetails.inputPrice)}
              {this.renderCostDetailsRow(
                '缓存输入',
                tokenPriceDetails.cachePrice
              )}
              {this.renderCostDetailsRow('输出', tokenPriceDetails.outputPrice)}
            </dl>
          </div>
        </div>
      </div>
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
          <Popover
            placement="bottomLeft"
            trigger="click"
            open={this.state.showCostDetails}
            onOpenChange={showCostDetails => this.setState({ showCostDetails })}
            content={() => this.renderCostDetailsPopover()}
          >
            <Tooltip title="查看积分消耗" mouseEnterDelay={0.4}>
              <Button
                size="small"
                className="button-component copilot-model-picker-selection-info-button small-button"
                {...controlAttributes({
                  controls: costDetailsContentId,
                  describedby: costDetailsContentId,
                  expanded: this.state.showCostDetails,
                  label: '查看 Copilot 模型的积分消耗',
                })}
                onKeyDown={this.onCostDetailsButtonKeyDown}
              >
                <Octicon symbol={octicons.info} />
              </Button>
            </Tooltip>
          </Popover>
        ) : null}
        <span>{this.props.selectionInfo.summary}</span>
      </div>
    )
  }
}

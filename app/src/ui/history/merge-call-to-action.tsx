import { Button } from '../lib/antd-ui/button'
import * as React from 'react'

import { ICompareBranch, HistoryTabMode } from '../../lib/app-state'
import { Repository } from '../../models/repository'
import { Branch } from '../../models/branch'
import { Dispatcher } from '../dispatcher'

import { formatNumber } from '../../lib/format-number'

interface IMergeCallToActionProps {
  readonly repository: Repository
  readonly dispatcher: Dispatcher
  readonly currentBranch: Branch
  readonly formState: ICompareBranch

  /**
   * Callback to execute after a merge has been performed
   */
  readonly onMerged: () => void
}

export class MergeCallToAction extends React.Component<
  IMergeCallToActionProps,
  {}
> {
  public render() {
    const count = this.props.formState.aheadBehind.behind

    return (
      <div className="merge-cta">
        {this.renderMergeDetails(
          this.props.formState,
          this.props.currentBranch
        )}

        <Button
          variant="primary"
          className="button-component"
          type="submit"
          isDisabled={count <= 0}
          render={props => (
            <button {...props} onClickCapture={this.onMergeClicked} />
          )}
        >
          合并到 <strong>{this.props.currentBranch.name}</strong>
        </Button>
      </div>
    )
  }

  private renderMergeDetails(formState: ICompareBranch, currentBranch: Branch) {
    const branch = formState.comparisonBranch
    const count = formState.aheadBehind.behind

    if (count > 0) {
      return (
        <div className="merge-message merge-message-legacy">
          将 <strong>{branch.name}</strong> 的{' '}
          <strong>{formatNumber(count)} 个提交</strong>合并到{' '}
          <strong>{currentBranch.name}</strong>。
        </div>
      )
    }

    return null
  }

  private onMergeClicked = async () => {
    const formState = this.props.formState

    this.props.dispatcher.incrementMetric('mergesInitiatedFromComparison')

    await this.props.dispatcher.mergeBranch(
      this.props.repository,
      formState.comparisonBranch,
      null
    )

    this.props.dispatcher.executeCompare(this.props.repository, {
      kind: HistoryTabMode.History,
    })

    this.props.dispatcher.updateCompareForm(this.props.repository, {
      showBranchList: false,
      filterText: '',
    })
    this.props.onMerged()
  }
}

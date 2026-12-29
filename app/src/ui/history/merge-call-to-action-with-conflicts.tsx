import { Dropdown } from '../lib/antd-ui/dropdown'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button } from '../lib/antd-ui/button'
import { Label } from '../lib/antd-ui/label'
import { Octicon } from '../octicons'
import { triangleDown } from '../octicons/octicons.generated'
import { controlAttributes } from '../lib/aria-types'
import { Description } from '../lib/antd-ui/description'

import * as React from 'react'

import { HistoryTabMode } from '../../lib/app-state'
import { Repository } from '../../models/repository'
import { Branch } from '../../models/branch'
import { Dispatcher } from '../dispatcher'
import { ActionStatusIcon } from '../lib/action-status-icon'
import { MergeTreeResult } from '../../models/merge'
import { ComputedAction } from '../../models/computed-action'

import { getMergeOptions, updateRebasePreview } from '../lib/update-branch'
import {
  MultiCommitOperationKind,
  isIdMultiCommitOperation,
} from '../../models/multi-commit-operation'
import { RebasePreview } from '../../models/rebase'

interface IMergeCallToActionWithConflictsProps {
  readonly repository: Repository
  readonly dispatcher: Dispatcher
  readonly mergeStatus: MergeTreeResult | null
  readonly currentBranch: Branch
  readonly comparisonBranch: Branch
  readonly commitsBehind: number
}

interface IMergeCallToActionWithConflictsState {
  readonly selectedOperation: MultiCommitOperationKind
  readonly rebasePreview: RebasePreview | null
}

export class MergeCallToActionWithConflicts extends React.Component<
  IMergeCallToActionWithConflictsProps,
  IMergeCallToActionWithConflictsState
> {
  /**
   * This is obtained by either the merge status or the rebase preview. Depending
   * on which option is selected in the dropdown.
   */
  private get computedAction(): ComputedAction | null {
    if (this.state.selectedOperation === MultiCommitOperationKind.Rebase) {
      return this.state.rebasePreview !== null
        ? this.state.rebasePreview.kind
        : null
    }
    return this.props.mergeStatus !== null ? this.props.mergeStatus.kind : null
  }

  /**
   * This is obtained by either the merge status or the rebase preview. Depending
   * on which option is selected in the dropdown.
   */
  private get commitCount(): number {
    const { selectedOperation, rebasePreview } = this.state
    if (selectedOperation === MultiCommitOperationKind.Rebase) {
      return rebasePreview !== null &&
        rebasePreview.kind === ComputedAction.Clean
        ? rebasePreview.commitsAhead.length
        : 0
    }

    return this.props.commitsBehind
  }

  public constructor(props: IMergeCallToActionWithConflictsProps) {
    super(props)

    this.state = {
      selectedOperation: MultiCommitOperationKind.Merge,
      rebasePreview: null,
    }
  }

  private isUpdateBranchDisabled(): boolean {
    if (this.commitCount <= 0) {
      return true
    }

    const { selectedOperation, rebasePreview } = this.state
    if (selectedOperation === MultiCommitOperationKind.Rebase) {
      return (
        rebasePreview === null || rebasePreview.kind !== ComputedAction.Clean
      )
    }

    return (
      this.props.mergeStatus != null &&
      this.props.mergeStatus.kind === ComputedAction.Invalid
    )
  }

  private updateRebasePreview = async (baseBranch: Branch) => {
    const { currentBranch: targetBranch, repository } = this.props
    updateRebasePreview(baseBranch, targetBranch, repository, rebasePreview => {
      this.setState({ rebasePreview })
    })
  }

  private onOperationChange = (operationId: string) => {
    if (!isIdMultiCommitOperation(operationId)) {
      return
    }

    this.setState({ selectedOperation: operationId })
    if (operationId === MultiCommitOperationKind.Rebase) {
      this.updateRebasePreview(this.props.comparisonBranch)
    }
  }

  private onOperationInvoked = async (
    event: React.MouseEvent<HTMLButtonElement>
  ) => {
    if (!isIdMultiCommitOperation(this.state.selectedOperation)) {
      return
    }
    event.preventDefault()

    const { dispatcher, repository } = this.props

    await this.dispatchOperation(this.state.selectedOperation)

    dispatcher.executeCompare(repository, {
      kind: HistoryTabMode.History,
    })

    dispatcher.updateCompareForm(repository, {
      showBranchList: false,
      filterText: '',
    })
  }

  private async dispatchOperation(
    operation: MultiCommitOperationKind
  ): Promise<void> {
    const {
      dispatcher,
      currentBranch,
      comparisonBranch,
      repository,
      mergeStatus,
    } = this.props

    if (operation === MultiCommitOperationKind.Rebase) {
      const commits =
        this.state.rebasePreview !== null &&
        this.state.rebasePreview.kind === ComputedAction.Clean
          ? this.state.rebasePreview.commitsAhead
          : []
      return dispatcher.startRebase(
        repository,
        comparisonBranch,
        currentBranch,
        commits
      )
    }

    const isSquash = operation === MultiCommitOperationKind.Squash
    dispatcher.initializeMultiCommitOperation(
      repository,
      {
        kind: MultiCommitOperationKind.Merge,
        isSquash,
        sourceBranch: comparisonBranch,
      },
      currentBranch,
      [],
      currentBranch.tip.sha
    )
    dispatcher.incrementMetric('mergesInitiatedFromComparison')

    return dispatcher.mergeBranch(
      repository,
      comparisonBranch,
      mergeStatus,
      isSquash
    )
  }

  public render() {
    const operations = getMergeOptions()
    const disabled = this.isUpdateBranchDisabled()
    const mergeDetails = this.commitCount > 0 ? this.renderMergeStatus() : null

    return (
      <div className="merge-cta">
        {mergeDetails}

        <ButtonGroup className="dropdown-select-button">
          <Button
            variant="primary"
            className="button-component invoke-button"
            type="button"
            isDisabled={disabled}
            onClick={this.onOperationInvoked}
          >
            {
              operations.find(item => item.id === this.state.selectedOperation)
                ?.label
            }
          </Button>
          <Dropdown>
            <Button
              type="button"
              variant="primary"
              className="button-component dropdown-button"
              {...controlAttributes({ label: '合并方式' })}
            >
              <Octicon symbol={triangleDown} />
            </Button>
            <Dropdown.Popover placement="bottom end" className="operation-menu">
              <Dropdown.Menu
                key={this.state.selectedOperation}
                selectionMode="single"
                disallowEmptySelection
                selectedKeys={[this.state.selectedOperation]}
                onAction={value => this.onOperationChange(String(value))}
                {...controlAttributes({ label: '合并方式' })}
              >
                {operations.map(item => (
                  <Dropdown.Item
                    key={item.id}
                    id={item.id}
                    textValue={item.label}
                  >
                    <Dropdown.ItemIndicator />
                    <div className="merge-strategy-description">
                      <Label>{item.label}</Label>
                      <Description>{item.description}</Description>
                    </div>
                  </Dropdown.Item>
                ))}
              </Dropdown.Menu>
            </Dropdown.Popover>
          </Dropdown>
        </ButtonGroup>
      </div>
    )
  }

  private renderMergeStatus() {
    if (this.computedAction === null) {
      return null
    }

    return (
      <div className="merge-status-component">
        <ActionStatusIcon
          status={{ kind: this.computedAction }}
          classNamePrefix="merge-status"
        />

        {this.renderStatusDetails()}
      </div>
    )
  }

  private renderStatusDetails() {
    const { currentBranch, comparisonBranch, mergeStatus } = this.props
    const { selectedOperation } = this.state
    if (this.computedAction === null) {
      return null
    }
    switch (this.computedAction) {
      case ComputedAction.Loading:
        return this.renderLoadingMessage()
      case ComputedAction.Clean:
        return this.renderCleanMessage(currentBranch, comparisonBranch)
      case ComputedAction.Invalid:
        return this.renderInvalidMessage()
    }

    if (
      selectedOperation !== MultiCommitOperationKind.Rebase &&
      mergeStatus !== null &&
      mergeStatus.kind === ComputedAction.Conflicts
    ) {
      return this.renderConflictedMergeMessage(
        currentBranch,
        comparisonBranch,
        mergeStatus.conflictedFiles
      )
    }
    return null
  }

  private renderLoadingMessage() {
    const { selectedOperation } = this.state
    return (
      <div className="merge-message merge-message-loading">
        {selectedOperation === MultiCommitOperationKind.Rebase
          ? '正在检查能否自动变基…'
          : selectedOperation === MultiCommitOperationKind.Squash
            ? '正在检查能否自动压缩合并…'
            : '正在检查能否自动合并…'}
      </div>
    )
  }

  private renderCleanMessage(currentBranch: Branch, branch: Branch) {
    if (this.commitCount <= 0) {
      return null
    }

    if (this.state.selectedOperation === MultiCommitOperationKind.Rebase) {
      return (
        <div className="merge-message">
          将 <strong>{currentBranch.name}</strong> 的{' '}
          <strong>{this.commitCount} 个提交</strong>重新应用到{' '}
          <strong>{branch.name}</strong> 之上。
        </div>
      )
    }

    const isSquash =
      this.state.selectedOperation === MultiCommitOperationKind.Squash
    return (
      <div className="merge-message">
        将 <strong>{branch.name}</strong> 的{' '}
        <strong>{this.commitCount} 个提交</strong>
        {isSquash ? '压缩为一次提交，再合并到 ' : '合并到 '}
        <strong>{currentBranch.name}</strong>。
      </div>
    )
  }

  private renderInvalidMessage() {
    if (this.state.selectedOperation === MultiCommitOperationKind.Rebase) {
      return (
        <div className="merge-message">
          无法开始变基，请检查所选分支是否有效。
        </div>
      )
    }

    return (
      <div className="merge-message">
        这两个分支没有共同的提交历史，无法合并。
      </div>
    )
  }

  private renderConflictedMergeMessage(
    currentBranch: Branch,
    branch: Branch,
    count: number
  ) {
    return (
      <div className="merge-message">
        将 <strong>{branch.name}</strong> 合并到{' '}
        <strong>{currentBranch.name}</strong> 时，预计有{' '}
        <strong>{count} 个文件</strong>会发生冲突。
      </div>
    )
  }
}

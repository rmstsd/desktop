import { Button, Flex, Typography } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import * as React from 'react'

import { Repository } from '../../models/repository'
import { Branch } from '../../models/branch'
import { PopupType } from '../../models/popup'

import { Dispatcher } from '../dispatcher'
import { FoldoutType } from '../../lib/app-state'

import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'

import { BranchList } from './branch-list'
import type { IBranchOperations } from './branch-list-item-context-menu'
import { IBranchListItem } from './group-branches'
import {
  getDefaultAriaLabelForBranch,
  renderDefaultBranch,
} from './branch-renderer'
import { IMatches } from '../../lib/fuzzy-find'
import { startTimer } from '../lib/timing'
import { dragAndDropManager } from '../../lib/drag-and-drop-manager'
import { DragType, DropTargetType } from '../../models/drag-drop'

interface IBranchesContainerProps {
  readonly dispatcher: Dispatcher
  readonly repository: Repository
  readonly allBranches: ReadonlyArray<Branch>
  readonly defaultBranch: Branch | null
  readonly currentBranch: Branch | null
  readonly operations?: IBranchOperations
  readonly recentBranches: ReadonlyArray<Branch>
  readonly onRenameBranch: (branchName: string) => void
  readonly onDeleteBranch: (branchName: string) => void
  readonly onCheckoutInNewWorktree?: (branch: Branch) => void
}

interface IBranchesContainerState {
  readonly selectedBranch: Branch | null
  readonly branchFilterText: string
}

/** Branch selection and local branch operations. */
export class BranchesContainer extends React.Component<
  IBranchesContainerProps,
  IBranchesContainerState
> {
  public constructor(props: IBranchesContainerProps) {
    super(props)

    this.state = {
      selectedBranch: props.currentBranch,
      branchFilterText: '',
    }
  }
  public render() {
    return (
      <Flex vertical={true} className="branches-container">
        <div className="branches-container-panel">
          {this.renderBranchList()}
        </div>
        {this.renderMergeButtonRow()}
      </Flex>
    )
  }

  private renderMergeButtonRow() {
    const { currentBranch } = this.props
    if (currentBranch === null) return null
    const label = '选择要合并到 ' + currentBranch.name + ' 的分支'
    return (
      <Flex
        className="branch-merge-action"
        style={{
          padding: token.paddingXS,
          borderTop: token.lineWidth + 'px solid ' + token.colorBorderSecondary,
        }}
      >
        <Button
          block={true}
          icon={<Octicon symbol={octicons.gitMerge} />}
          onClick={this.onMergeClick}
        >
          <Typography.Text
            ellipsis={{ tooltip: label }}
            style={{ minWidth: 0, color: 'inherit' }}
          >
            {label}
          </Typography.Text>
        </Button>
      </Flex>
    )
  }

  private renderBranch = (
    item: IBranchListItem,
    matches: IMatches,
    authorDate: Date | undefined
  ) => {
    return renderDefaultBranch(
      item,
      matches,
      this.props.currentBranch,
      authorDate,
      this.onDropOntoBranch,
      this.onDropOntoCurrentBranch
    )
  }

  private getBranchAriaLabel = (
    item: IBranchListItem,
    authorDate: Date | undefined
  ): string => {
    return getDefaultAriaLabelForBranch(item, authorDate)
  }
  private renderBranchList() {
    return (
      <BranchList
        repository={this.props.repository}
        defaultBranch={this.props.defaultBranch}
        currentBranch={this.props.currentBranch}
        operations={this.props.operations}
        allBranches={this.props.allBranches}
        recentBranches={this.props.recentBranches}
        onItemClick={this.onBranchItemClick}
        filterText={this.state.branchFilterText}
        onFilterTextChanged={this.onBranchFilterTextChanged}
        selectedBranch={this.state.selectedBranch}
        onSelectionChanged={this.onBranchSelectionChanged}
        canCreateNewBranch
        onCreateNewBranch={this.onCreateBranchWithName}
        renderBranch={this.renderBranch}
        getBranchAriaLabel={this.getBranchAriaLabel}
        hideFilterRow={dragAndDropManager.isDragOfTypeInProgress(
          DragType.Commit
        )}
        renderPreList={this.renderPreList}
        onRenameBranch={this.props.onRenameBranch}
        onDeleteBranch={this.props.onDeleteBranch}
        onCheckoutInNewWorktree={this.props.onCheckoutInNewWorktree}
      />
    )
  }

  private renderPreList = () => {
    if (!dragAndDropManager.isDragOfTypeInProgress(DragType.Commit)) {
      return null
    }

    const label = '新建分支'

    return (
      <div
        className="branches-list-item new-branch-drop"
        onMouseEnter={this.onMouseEnterNewBranchDrop}
        onMouseLeave={this.onMouseLeaveNewBranchDrop}
        onMouseUp={this.onMouseUpNewBranchDrop}
      >
        <Octicon className="icon" symbol={octicons.plus} />
        <div className="name new-branch-drop-label">{label}</div>
      </div>
    )
  }

  private onMouseUpNewBranchDrop = async () => {
    const { dragData } = dragAndDropManager
    if (dragData === null || dragData.type !== DragType.Commit) {
      return
    }

    const { dispatcher, repository, currentBranch } = this.props

    await dispatcher.setCherryPickCreateBranchFlowStep(
      repository,
      '',
      dragData.commits,
      currentBranch
    )

    this.props.dispatcher.showPopup({
      type: PopupType.MultiCommitOperation,
      repository,
    })
  }

  private onMouseEnterNewBranchDrop = () => {
    // This is just used for displaying on windows drag ghost.
    // Thus, it doesn't have to be an actual branch name.
    dragAndDropManager.emitEnterDropTarget({
      type: DropTargetType.Branch,
      branchName: '新分支',
    })
  }

  private onMouseLeaveNewBranchDrop = () => {
    dragAndDropManager.emitLeaveDropTarget()
  }

  private onMergeClick = () => {
    this.props.dispatcher.closeFoldout(FoldoutType.Branch)
    this.props.dispatcher.startMergeBranchOperation(this.props.repository)
  }

  private onBranchItemClick = (branch: Branch) => {
    const { repository, dispatcher } = this.props
    dispatcher.closeFoldout(FoldoutType.Branch)

    const timer = startTimer('checkout branch from list', repository)
    dispatcher.checkoutBranch(repository, branch).then(() => timer.done())
  }

  private onBranchSelectionChanged = (selectedBranch: Branch | null) => {
    this.setState({ selectedBranch })
  }

  private onBranchFilterTextChanged = (text: string) => {
    this.setState({ branchFilterText: text })
  }

  private onCreateBranchWithName = (name: string) => {
    const { repository, dispatcher } = this.props

    dispatcher.closeFoldout(FoldoutType.Branch)
    dispatcher.showPopup({
      type: PopupType.CreateBranch,
      repository,
      initialName: name,
    })
  }

  /**
   * Method is to handle when something is dragged and dropped onto a branch
   * in the branch dropdown.
   *
   * Currently this is being implemented with cherry picking. But, this could be
   * expanded if we ever dropped something else on a branch; in which case,
   * we would likely have to check the app state to see what action is being
   * performed. As this branch container is not being used anywhere except
   * for the branch dropdown, we are not going to pass the repository state down
   * during this implementation.
   */
  private onDropOntoBranch = (branchName: string) => {
    const branch = this.props.allBranches.find(b => b.name === branchName)
    if (branch === undefined) {
      log.warn(
        '[branches-container] - Branch name of branch dropped on does not exist.'
      )
      return
    }

    if (dragAndDropManager.isDragOfType(DragType.Commit)) {
      this.props.dispatcher.startCherryPickWithBranch(
        this.props.repository,
        branch
      )
    }
  }

  private onDropOntoCurrentBranch = () => {
    if (dragAndDropManager.isDragOfType(DragType.Commit)) {
      this.props.dispatcher.incrementMetric('dragStartedAndCanceledCount')
    }
  }
}

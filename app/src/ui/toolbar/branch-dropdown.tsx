import { Surface } from '../lib/antd-ui/surface'
import {
  positionFoldout,
  dismissFoldout,
  foldoutFocusOptions,
} from '../window/foldout'
import { FocusTrap } from 'focus-trap-react'
import * as React from 'react'
import { isAssistedCommitRepositoryLocked } from '../../models/assisted-commit-run'
import { isRepositoryAffectedByAssistedCommit } from '../../lib/git/repository-operation'
import { Dispatcher } from '../dispatcher'
import { Repository } from '../../models/repository'
import { TipState } from '../../models/tip'

import {
  FoldoutType,
  IRepositoryState,
  isRebaseConflictState,
} from '../../lib/app-state'
import { BranchesContainer, PullRequestBadge } from '../branches'
import { BranchesTab } from '../../models/branches-tab'
import { PullRequest } from '../../models/pull-request'
import { CICheckRunPopover } from '../check-runs/ci-check-run-popover'
import { Branch } from '../../models/branch'
import { PopupType } from '../../models/popup'
import {
  areBranchActionsLocked,
  confirmBranchDeletion,
  IBranchOperations,
} from '../branches/branch-list-item-context-menu'

interface IBranchDropdownProps {
  readonly dispatcher: Dispatcher

  /** The currently selected repository. */
  readonly repository: Repository

  /** The current repository state as derived from AppState */
  readonly repositoryState: IRepositoryState

  /** Whether or not the branch dropdown is currently open */
  readonly isOpen: boolean

  /** The currently selected tab. */
  readonly selectedTab: BranchesTab

  readonly showCIStatusPopover: boolean

  /** Whether the dropdown will trap focus or not. Defaults to true.
   *
   * Example of usage: If a dropdown is open and then a dialog subsequently, the
   * focus trap logic will stop propagation of the focus event to the dialog.
   * Thus, we want to disable this when dialogs are open since they will be
   * using the dialog focus management.
   */
  readonly enableFocusTrap: boolean

  readonly underlineLinks: boolean
}

/**
 * The branch picker opened by Ctrl+B or the switch-branch command.
 */
export class BranchDropdown extends React.Component<IBranchDropdownProps> {
  private badgeRef: HTMLElement | null = null

  private getBranchOperations(): IBranchOperations | undefined {
    const { dispatcher, repository, repositoryState } = this.props
    const { tip } = repositoryState.branchesState
    if (
      tip.kind !== TipState.Valid ||
      areBranchActionsLocked(repository, repositoryState)
    ) {
      return undefined
    }
    return {
      currentBranch: tip.branch,
      dispatcher,
      repository,
      onBeforeAction: () => dispatcher.closeFoldout(FoldoutType.Branch),
    }
  }

  private renderBranchFoldout = (): React.JSX.Element | null => {
    const { branchesState } = this.props.repositoryState
    const { tip } = branchesState
    const currentBranch = tip.kind === TipState.Valid ? tip.branch : null
    return (
      <BranchesContainer
        allBranches={branchesState.allBranches}
        recentBranches={branchesState.recentBranches}
        currentBranch={currentBranch}
        operations={this.getBranchOperations()}
        defaultBranch={branchesState.defaultBranch}
        dispatcher={this.props.dispatcher}
        repository={this.props.repository}
        selectedTab={this.props.selectedTab}
        pullRequests={branchesState.openPullRequests}
        currentPullRequest={branchesState.currentPullRequest}
        isLoadingPullRequests={branchesState.isLoadingPullRequests}
        onDeleteBranch={this.onDeleteBranch}
        onRenameBranch={this.onRenameBranch}
        onCheckoutInNewWorktree={this.onCheckoutInNewWorktree}
        onCheckoutPRInNewWorktree={this.onCheckoutPRInNewWorktree}
        underlineLinks={this.props.underlineLinks}
      />
    )
  }

  private closeBranchFoldout = () => {
    this.props.dispatcher.closeFoldout(FoldoutType.Branch)
  }

  public render() {
    const { isOpen, repositoryState, enableFocusTrap } = this.props
    const { checkoutProgress, changesState, branchesState } = repositoryState
    const { conflictState } = changesState
    const canOpen =
      branchesState.tip.kind !== TipState.Unknown &&
      checkoutProgress === null &&
      !(conflictState && isRebaseConflictState(conflictState)) &&
      !isAssistedCommitRepositoryLocked(changesState.assistedCommit) &&
      !isRepositoryAffectedByAssistedCommit(this.props.repository.path)

    return (
      <>
        {isOpen && canOpen && (
          <div className="toolbar-dropdown branch-foldout">
            <FocusTrap
              active={enableFocusTrap}
              focusTrapOptions={foldoutFocusOptions}
            >
              <div id="foldout-container" ref={positionFoldout}>
                <div
                  className="overlay"
                  tabIndex={-1}
                  onClick={() => this.closeBranchFoldout()}
                />
                <Surface
                  className="foldout"
                  style={{
                    marginLeft: 0,
                    width: 'min(365px, 100vw)',
                  }}
                  tabIndex={-1}
                  onKeyDown={event =>
                    dismissFoldout(event, () => this.closeBranchFoldout())
                  }
                >
                  {this.renderBranchFoldout()}
                </Surface>
              </div>
            </FocusTrap>
          </div>
        )}
        {this.renderPullRequestInfo()}
        {this.props.showCIStatusPopover && this.renderPopover()}
      </>
    )
  }

  private getBranchWithName(branchName: string): Branch | undefined {
    return this.props.repositoryState.branchesState.allBranches.find(
      branch => branch.name === branchName
    )
  }

  private onRenameBranch = (branchName: string) => {
    const branch = this.getBranchWithName(branchName)

    if (branch === undefined) {
      return
    }

    this.props.dispatcher.showPopup({
      type: PopupType.RenameBranch,
      repository: this.props.repository,
      branch,
    })
  }

  private onDeleteBranch = async (branchName: string) => {
    const branch = this.getBranchWithName(branchName)
    const { dispatcher, repository } = this.props

    if (branch !== undefined) {
      await confirmBranchDeletion(dispatcher, repository, branch)
    }
  }

  private onCheckoutInNewWorktree = (branch: Branch) => {
    this.props.dispatcher.closeFoldout(FoldoutType.Branch)
    this.props.dispatcher.showPopup({
      type: PopupType.AddWorktree,
      repository: this.props.repository,
      initialBranchName: branch.name,
      initialWorktreeName: `${this.props.repository.name}-${branch.nameWithoutRemote}`,
    })
  }

  private onCheckoutPRInNewWorktree = (pullRequest: PullRequest) => {
    this.props.dispatcher.closeFoldout(FoldoutType.Branch)
    this.props.dispatcher.showPopup({
      type: PopupType.AddWorktree,
      repository: this.props.repository,
      initialBranchName: pullRequest.head.ref,
      initialWorktreeName: `${this.props.repository.name}-${pullRequest.pullRequestNumber}`,
    })
  }

  private onBadgeClick = () => {
    this.props.dispatcher.closeFoldout(FoldoutType.Branch)

    if (this.props.showCIStatusPopover) {
      this.closePopover()
      return
    }

    this.openPopover()
  }

  private openPopover = () => {
    this.props.dispatcher.setShowCIStatusPopover(true)
  }

  private closePopover = (event?: MouseEvent) => {
    if (event === undefined) {
      this.props.dispatcher.setShowCIStatusPopover(false)
      return
    }

    const { target } = event
    const prBadgeElem = document.getElementById('pr-badge')
    const rerunDialog = document.getElementById('rerun-check-runs')
    if (
      target !== null &&
      target instanceof Node &&
      ((prBadgeElem !== null && prBadgeElem.contains(target)) ||
        (rerunDialog !== null && rerunDialog.contains(target)))
    ) {
      return
    }

    this.props.dispatcher.setShowCIStatusPopover(false)
  }

  private renderPopover() {
    const pr = this.props.repositoryState.branchesState.currentPullRequest
    const { tip } = this.props.repositoryState.branchesState
    // This is used for retrieving the PR's action check runs (if exist). For
    // forked repo PRs, we must use the upstreamWithoutRemote as we make are own
    // temporary branch in Desktop for these that doesn't exist remotely (and
    // thus doesn't exist in action's world). The upstreamWIthoutRemote will
    // match a non forked PR. It _should_ only be null for a local branch..
    // which _should_ not happen in this context. But, worst case, the user
    // simply won't be able to retreive action steps and will get check run list
    // items that are given for non-action checks.
    const currentBranchName =
      tip.kind === TipState.Valid
        ? (tip.branch.upstreamWithoutRemote ?? tip.branch.name)
        : ''

    if (pr === null) {
      return null
    }

    return (
      <CICheckRunPopover
        prNumber={pr.pullRequestNumber}
        dispatcher={this.props.dispatcher}
        repository={pr.base.gitHubRepository}
        localRepository={this.props.repository}
        branchName={currentBranchName}
        anchor={this.badgeRef}
        closePopover={this.closePopover}
      />
    )
  }

  private onBadgeRef = (ref: HTMLButtonElement | null) => {
    this.badgeRef = ref
  }

  private renderPullRequestInfo() {
    const pr = this.props.repositoryState.branchesState.currentPullRequest

    if (pr === null) {
      return null
    }

    return (
      <PullRequestBadge
        number={pr.pullRequestNumber}
        dispatcher={this.props.dispatcher}
        repository={pr.base.gitHubRepository}
        localRepository={this.props.repository}
        onBadgeRef={this.onBadgeRef}
        onBadgeClick={this.onBadgeClick}
        showCIStatusPopover={this.props.showCIStatusPopover}
      />
    )
  }
}

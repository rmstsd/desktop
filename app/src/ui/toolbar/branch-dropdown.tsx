import {
  positionFoldout,
  dismissFoldout,
  foldoutFocusOptions,
} from '../window/foldout'
import { FocusTrap } from 'focus-trap-react'
import * as React from 'react'
import {
  areBranchActionsLocked,
  getBranchAfterDeletion,
} from '../../lib/branch'
import { Dispatcher } from '../dispatcher'
import { Repository } from '../../models/repository'
import { TipState } from '../../models/tip'

import { FoldoutType, IRepositoryState } from '../../lib/app-state'
import { BranchesContainer } from '../branches'
import { Branch } from '../../models/branch'
import { PopupType } from '../../models/popup'
import {
  confirmBranchDeletion,
  IBranchOperations,
} from '../branches/branch-list-item-context-menu'

const branchPanelWidth = 'min(365px, 100vw)'

interface IBranchDropdownProps {
  readonly dispatcher: Dispatcher

  /** The currently selected repository. */
  readonly repository: Repository

  /** The current repository state as derived from AppState */
  readonly repositoryState: IRepositoryState

  /** Whether or not the branch dropdown is currently open */
  readonly isOpen: boolean

  /** Whether the dropdown will trap focus or not. Defaults to true.
   *
   * Example of usage: If a dropdown is open and then a dialog subsequently, the
   * focus trap logic will stop propagation of the focus event to the dialog.
   * Thus, we want to disable this when dialogs are open since they will be
   * using the dialog focus management.
   */
  readonly enableFocusTrap: boolean
}

/**
 * The branch picker opened by Ctrl+B or the switch-branch command.
 */
export class BranchDropdown extends React.Component<IBranchDropdownProps> {
  private getBranchOperations(): IBranchOperations | undefined {
    const { dispatcher, repository, repositoryState } = this.props
    const { tip } = repositoryState.branchesState
    if (tip.kind !== TipState.Valid) {
      return undefined
    }
    return {
      currentBranch: tip.branch,
      canDeleteCurrent: getBranchAfterDeletion(repositoryState) !== undefined,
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
        canCreateNewBranch={tip.kind !== TipState.Unborn}
        allBranches={branchesState.allBranches}
        recentBranches={branchesState.recentBranches}
        currentBranch={currentBranch}
        operations={this.getBranchOperations()}
        defaultBranch={branchesState.defaultBranch}
        dispatcher={this.props.dispatcher}
        repository={this.props.repository}
        onDeleteBranch={this.onDeleteBranch}
        onRenameBranch={this.onRenameBranch}
        onCheckoutInNewWorktree={this.onCheckoutInNewWorktree}
      />
    )
  }

  private closeBranchFoldout = () => {
    this.props.dispatcher.closeFoldout(FoldoutType.Branch)
  }

  public render() {
    const { isOpen, repositoryState, enableFocusTrap } = this.props
    const canOpen = !areBranchActionsLocked(
      this.props.repository,
      repositoryState
    )

    return (
      <>
        {isOpen && canOpen && (
          <div
            className="toolbar-dropdown branch-foldout"
            style={{
              position: 'absolute',
              insetInline: 0,
              bottom: 0,
              marginInline: 'auto',
              width: branchPanelWidth,
            }}
          >
            <FocusTrap
              active={enableFocusTrap}
              focusTrapOptions={foldoutFocusOptions}
            >
              <div
                className="branch-dropdown-container"
                id="foldout-container"
                ref={positionFoldout}
              >
                <div
                  className="overlay branch-dropdown-overlay"
                  tabIndex={-1}
                  onClick={() => this.closeBranchFoldout()}
                />
                <div
                  className="foldout branch-dropdown-panel"
                  style={{
                    marginLeft: 0,
                    width: branchPanelWidth,
                  }}
                  tabIndex={-1}
                  onKeyDown={event =>
                    dismissFoldout(event, () => this.closeBranchFoldout())
                  }
                >
                  {this.renderBranchFoldout()}
                </div>
              </div>
            </FocusTrap>
          </div>
        )}
      </>
    )
  }

  private onRenameBranch = (branch: Branch) => {
    this.closeBranchFoldout()
    this.props.dispatcher.showPopup({
      type: PopupType.RenameBranch,
      repository: this.props.repository,
      branch,
    })
  }

  private onDeleteBranch = (branch: Branch) => {
    this.closeBranchFoldout()
    const { dispatcher, repository } = this.props
    return confirmBranchDeletion(dispatcher, repository, branch)
  }

  private onCheckoutInNewWorktree = (branch: Branch) => {
    this.props.dispatcher.closeFoldout(FoldoutType.Branch)
    this.props.dispatcher.showPopup({
      type: PopupType.AddWorktree,
      repository: this.props.repository,
      initialBranch: branch,
      initialWorktreeName: `${this.props.repository.name}-${branch.nameWithoutRemote}`,
    })
  }
}

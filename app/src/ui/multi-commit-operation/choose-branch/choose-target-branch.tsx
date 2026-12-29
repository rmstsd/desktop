import { Button, Flex, Form, Tooltip, Typography } from 'antd'
import { ModalHost } from '../../window/modal-host'
import { desktopToken as token } from '../../lib/antd-theme'
import { Octicon } from '../../octicons'
import { x as closeIcon } from '../../octicons/octicons.generated'

import * as React from 'react'
import { Branch } from '../../../models/branch'
import { IMatches } from '../../../lib/fuzzy-find'

import {
  BranchList,
  IBranchListItem,
  renderDefaultBranch,
} from '../../branches'
import { ClickSource } from '../../lib/list'
import { getDefaultAriaLabelForBranch } from '../../branches/branch-renderer'
import { Repository } from '../../../models/repository'

interface IChooseTargetBranchDialogProps {
  readonly repository: Repository
  /**
   * See IBranchesState.defaultBranch
   */
  readonly defaultBranch: Branch | null

  /**
   * The currently checked out branch
   */
  readonly currentBranch: Branch

  /**
   * See IBranchesState.allBranches
   */
  readonly allBranches: ReadonlyArray<Branch>

  /**
   * See IBranchesState.recentBranches
   */
  readonly recentBranches: ReadonlyArray<Branch>

  /**
   * Number of commits to cherry pick
   */
  readonly commitCount: number

  /**
   * A function that's called when the user selects a branch and hits start
   * cherry pick
   */
  readonly onCherryPick: (targetBranch: Branch) => void

  /**
   * A function that's called when the dialog is dismissed by the user in the
   * ways described in the Dialog component's dismissable prop.
   */
  readonly onDismissed: () => void

  /**
   * Call back to invoke create new branch dialog
   */
  readonly onCreateNewBranch: (targetBranchName: string) => void
}

interface IChooseTargetBranchDialogState {
  /** The currently selected branch. */
  readonly selectedBranch: Branch | null

  /** The filter text to use in the branch selector */
  readonly filterText: string

  /** When there are no branches to show, prompt for create branch */
  readonly isCreateBranchState: boolean
}

/** A component for choosing the target branch for cherry-picking commits. */
export class ChooseTargetBranchDialog extends React.Component<
  IChooseTargetBranchDialogProps,
  IChooseTargetBranchDialogState
> {
  public constructor(props: IChooseTargetBranchDialogProps) {
    super(props)

    this.state = {
      selectedBranch: null,
      filterText: '',
      isCreateBranchState: props.allBranches.length === 0,
    }
  }

  private onFilterTextChanged = (filterText: string) => {
    this.setState({ filterText })
  }

  private onSelectionChanged = (selectedBranch: Branch | null) => {
    this.setState({ selectedBranch })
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
      authorDate
    )
  }

  private getBranchAriaLabel = (
    item: IBranchListItem,
    authorDate: Date | undefined
  ): string => {
    return getDefaultAriaLabelForBranch(item, authorDate)
  }

  private onEnterPressed = (branch: Branch, source: ClickSource) => {
    if (source.kind !== 'keyboard' || source.event.key !== 'Enter') {
      return
    }

    source.event.preventDefault()

    const { selectedBranch } = this.state
    if (selectedBranch !== null && selectedBranch.name === branch.name) {
      this.startCherryPick()
    }
  }

  private canCherryPickOntoSelectedBranch() {
    const { selectedBranch, isCreateBranchState } = this.state
    return (
      (selectedBranch !== null && !this.selectedBranchIsCurrentBranch()) ||
      isCreateBranchState
    )
  }

  private selectedBranchIsCurrentBranch() {
    const { selectedBranch } = this.state
    const currentBranch = this.props.currentBranch
    return (
      selectedBranch !== null &&
      currentBranch !== null &&
      selectedBranch.name === currentBranch.name
    )
  }

  private renderOkButtonText() {
    const { selectedBranch, isCreateBranchState } = this.state

    if (isCreateBranchState) {
      return '拣选到新分支'
    }

    const okButtonText = `拣选 ${this.props.commitCount} 个提交`

    if (selectedBranch !== null) {
      return (
        <>
          {okButtonText}到 <strong>{selectedBranch.name}</strong>…
        </>
      )
    }

    return okButtonText
  }

  private onFilterListResultsChanged = (resultCount: number) => {
    const { isCreateBranchState } = this.state
    if (resultCount === 0 && !isCreateBranchState) {
      this.setState({ isCreateBranchState: true })
    } else if (resultCount > 0 && isCreateBranchState) {
      this.setState({ isCreateBranchState: false })
    }
  }

  public render() {
    const tooltip = this.selectedBranchIsCurrentBranch()
      ? '不能将提交拣选到其所在的分支'
      : undefined

    return (
      <ModalHost
        id="cherry-pick"
        onDismissed={this.props.onDismissed}
        onSubmit={this.onSubmit}
      >
        {({ headingId, dismiss }) => (
          <>
            <Flex
              className="dialog-header"
              align="center"
              gap={token.marginXS}
              style={{ padding: `${token.paddingSM}px ${token.paddingLG}px` }}
            >
              <Typography.Title
                level={5}
                id={headingId}
                style={{ margin: 0, flex: 1 }}
              >
                将 {this.props.commitCount} 个提交拣选到分支
              </Typography.Title>
              <Button
                type="text"
                size="small"
                className="close"
                title="关闭"
                icon={<Octicon symbol={closeIcon} />}
                onClick={dismiss}
              />
            </Flex>
            <Form layout="vertical" onFinish={this.onSubmit} onReset={dismiss}>
              <Flex
                className="cherry-pick-target-branches"
                vertical={true}
                style={{
                  padding: token.paddingLG,
                  paddingTop: token.paddingXS,
                }}
              >
                <BranchList
                  repository={this.props.repository}
                  allBranches={this.props.allBranches}
                  currentBranch={this.props.currentBranch}
                  defaultBranch={this.props.defaultBranch}
                  recentBranches={this.props.recentBranches}
                  filterText={this.state.filterText}
                  onFilterTextChanged={this.onFilterTextChanged}
                  onFilterListResultsChanged={this.onFilterListResultsChanged}
                  selectedBranch={this.state.selectedBranch}
                  onSelectionChanged={this.onSelectionChanged}
                  canCreateNewBranch={true}
                  onCreateNewBranch={this.props.onCreateNewBranch}
                  renderBranch={this.renderBranch}
                  getBranchAriaLabel={this.getBranchAriaLabel}
                  onItemClick={this.onEnterPressed}
                />
              </Flex>
              <Flex
                className="cherry-pick-target-actions"
                justify="end"
                gap={token.marginXS}
                style={{
                  padding: `${token.paddingSM}px ${token.paddingLG}px`,
                  background: token.colorBgLayout,
                  borderTop: `1px solid ${token.colorBorderSecondary}`,
                }}
              >
                <Tooltip mouseEnterDelay={0.4} title={tooltip}>
                  <Button
                    type="primary"
                    htmlType="submit"
                    disabled={!this.canCherryPickOntoSelectedBranch()}
                  >
                    {this.renderOkButtonText()}
                  </Button>
                </Tooltip>
              </Flex>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private onSubmit = async () => {
    const { isCreateBranchState, filterText } = this.state
    if (isCreateBranchState) {
      this.props.onCreateNewBranch(filterText)
      return
    }

    this.startCherryPick()
  }

  private startCherryPick = async () => {
    const { selectedBranch } = this.state

    if (selectedBranch === null || !this.canCherryPickOntoSelectedBranch()) {
      return
    }

    this.props.onCherryPick(selectedBranch)
  }
}

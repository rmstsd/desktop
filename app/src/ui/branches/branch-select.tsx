import { Popover } from '../lib/antd-ui/popover'
import { Button } from '../lib/antd-ui/button'
import { Octicon } from '../octicons'
import { x as closeIcon, triangleDown } from '../octicons/octicons.generated'
import * as React from 'react'
import { IMatches } from '../../lib/fuzzy-find'
import { Branch } from '../../models/branch'
import { ClickSource } from '../lib/list'

import { BranchList } from './branch-list'
import {
  getDefaultAriaLabelForBranch,
  renderDefaultBranch,
} from './branch-renderer'
import { IBranchListItem } from './group-branches'
import { Repository } from '../../models/repository'

interface IBranchSelectProps {
  readonly repository: Repository

  /** The initially selected branch. */
  readonly branch: Branch | null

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

  /** Called when the user changes the selected branch. */
  readonly onChange?: (branch: Branch) => void

  /** Optional: No branches message */
  readonly noBranchesMessage?: string | React.JSX.Element
}

interface IBranchSelectState {
  readonly pickerOpen: boolean
  readonly selectedBranch: Branch | null
  readonly filterText: string
}

/**
 * A branch select element for filter and selecting a branch.
 */
export class BranchSelect extends React.Component<
  IBranchSelectProps,
  IBranchSelectState
> {
  private readonly pickerId = crypto.randomUUID()

  public constructor(props: IBranchSelectProps) {
    super(props)

    this.state = {
      pickerOpen: false,
      selectedBranch: props.branch,
      filterText: '',
    }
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

  private onItemClick = (branch: Branch, source: ClickSource) => {
    source.event.preventDefault()
    this.setState({ pickerOpen: false })
    this.setState({ selectedBranch: branch })
    this.props.onChange?.(branch)
  }

  private onFilterTextChanged = (filterText: string) => {
    this.setState({ filterText })
  }

  public render() {
    const {
      currentBranch,
      defaultBranch,
      recentBranches,
      allBranches,
      noBranchesMessage,
    } = this.props

    const { filterText, selectedBranch } = this.state

    const buttonContent = (
      <>
        <span className="popover-dropdown-button-label">目标分支</span>
        {selectedBranch?.name ?? ''}
      </>
    )

    return (
      <div className="popover-dropdown-component target-branch-picker">
        <Popover
          isOpen={this.state.pickerOpen}
          onOpenChange={pickerOpen => this.setState({ pickerOpen })}
        >
          <Button
            variant="secondary"
            id={this.pickerId}
            className="button-component"
          >
            <div className="button-content target-branch-selection">{buttonContent}</div>
            <Octicon symbol={triangleDown} />
          </Button>
          <Popover.Content
            placement="bottom start"
            className="popover-component popover-dropdown-popover"
            maxHeight={500}
          >
            <Popover.Arrow />
            <Popover.Dialog className="popover-content">
              <div className="popover-dropdown-wrapper target-branch-popover">
                <div className="popover-dropdown-header target-branch-popover-header">
                  <Popover.Heading level={3}>选择目标分支</Popover.Heading>
                  <Button
                    slot="close"
                    variant="ghost"
                    size="sm"
                    className="close"
                  >
                    <span className="sr-only">关闭</span>
                    <Octicon symbol={closeIcon} />
                  </Button>
                </div>
                <div className="popover-dropdown-content target-branch-options">
                  <BranchList
                    repository={this.props.repository}
                    allBranches={allBranches}
                    currentBranch={currentBranch}
                    defaultBranch={defaultBranch}
                    recentBranches={recentBranches}
                    filterText={filterText}
                    onFilterTextChanged={this.onFilterTextChanged}
                    selectedBranch={selectedBranch}
                    canCreateNewBranch={false}
                    renderBranch={this.renderBranch}
                    getBranchAriaLabel={this.getBranchAriaLabel}
                    onItemClick={this.onItemClick}
                    noBranchesMessage={noBranchesMessage}
                  />
                </div>
              </div>
            </Popover.Dialog>
          </Popover.Content>
        </Popover>
      </div>
    )
  }
}

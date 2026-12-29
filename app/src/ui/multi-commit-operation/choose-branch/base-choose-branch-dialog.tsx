import { Dropdown } from '../../lib/antd-ui/dropdown'
import { ButtonGroup } from '../../lib/antd-ui/button-group'
import { Label } from '../../lib/antd-ui/label'
import { triangleDown } from '../../octicons/octicons.generated'
import { controlAttributes } from '../../lib/aria-types'
import { Tooltip } from '../../lib/antd-ui/tooltip'
import { Description } from '../../lib/antd-ui/description'
import { ModalHost } from '../../window/modal-host'
import { Form } from '../../lib/antd-ui/form'
import { Fieldset } from '../../lib/antd-ui/fieldset'
import { Button } from '../../lib/antd-ui/button'
import { Octicon } from '../../octicons'
import { x as closeIcon } from '../../octicons/octicons.generated'

import { Modal } from '../../lib/antd-ui/modal'
import * as React from 'react'
import { Branch } from '../../../models/branch'
import { Repository } from '../../../models/repository'
import { IMatches } from '../../../lib/fuzzy-find'

import {
  BranchList,
  IBranchListItem,
  renderDefaultBranch,
} from '../../branches'
import { Dispatcher } from '../../dispatcher'
import { ClickSource } from '../../lib/list'

import {
  MultiCommitOperationKind,
  isIdMultiCommitOperation,
} from '../../../models/multi-commit-operation'
import { assertNever } from '../../../lib/fatal-error'
import { getMergeOptions } from '../../lib/update-branch'
import { getDefaultAriaLabelForBranch } from '../../branches/branch-renderer'
import { ComputedAction } from '../../../models/computed-action'

export function canStartOperation(
  selectedBranch: Branch | null,
  currentBranch: Branch,
  commitCount: number | undefined,
  statusKind: ComputedAction | undefined
): boolean {
  // Is there even a branch selected?
  if (selectedBranch === null) {
    return false
  }

  // Is the selected branch the current branch?
  if (selectedBranch.ref === currentBranch?.ref) {
    return false
  }

  // We can always start if there are conflicts, we'll just
  // have to deal with the conflicts post the operation
  if (statusKind === ComputedAction.Conflicts) {
    return true
  }

  // Are there even commits to operate on?
  if (commitCount === undefined || commitCount === 0) {
    return false
  }

  return statusKind !== ComputedAction.Invalid
}

export interface IBaseChooseBranchDialogProps {
  readonly dispatcher: Dispatcher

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
   * The branch to select when dialog it is opened
   */
  readonly initialBranch?: Branch

  /**
   * See IBranchesState.allBranches
   */
  readonly allBranches: ReadonlyArray<Branch>

  /**
   * See IBranchesState.recentBranches
   */
  readonly recentBranches: ReadonlyArray<Branch>

  /**
   * Type of operation (Merge, Squash, Rebase)
   */
  readonly operation: MultiCommitOperationKind

  /**
   * A function that's called when the dialog is dismissed by the user in the
   * ways described in the Dialog component's dismissable prop.
   */
  readonly onDismissed: () => void
}

export interface IChooseBranchDialogProps extends IBaseChooseBranchDialogProps {
  readonly children?: React.ReactNode

  readonly selectedBranch: Branch | null
  readonly dialogTitle: string | React.JSX.Element | undefined
  readonly submitButtonTooltip?: string
  readonly canStartOperation: boolean
  readonly start: () => void
  readonly onSelectionChanged: (selectedBranch: Branch | null) => void
}

export interface IChooseBranchDialogState {
  /** The filter text to use in the branch selector */
  readonly filterText: string
}

export class ChooseBranchDialog extends React.Component<
  IChooseBranchDialogProps,
  IChooseBranchDialogState
> {
  public constructor(props: IChooseBranchDialogProps) {
    super(props)

    this.state = {
      filterText: '',
    }
  }

  public componentDidMount(): void {
    const initialSelectedBranch = this.resolveSelectedBranch()
    if (
      initialSelectedBranch !== null &&
      initialSelectedBranch.ref !== this.props.selectedBranch?.ref
    ) {
      this.props.onSelectionChanged(initialSelectedBranch)
    }
  }

  /**
   * Returns the branch to use as the selected branch in the dialog.
   *
   * The initial branch is used if defined, otherwise the default branch will be
   * compared to the current branch.
   *
   * If the current branch is the default branch, `null` is returned. Otherwise
   * the default branch is used.
   */
  private resolveSelectedBranch(): Branch | null {
    const { currentBranch, defaultBranch, initialBranch } = this.props

    if (initialBranch !== undefined) {
      return initialBranch
    }

    return currentBranch.ref === defaultBranch?.ref ? null : defaultBranch
  }

  private onFilterTextChanged = (filterText: string) => {
    this.setState({ filterText })
  }

  private onItemClick = (branch: Branch, source: ClickSource) => {
    if (source.kind !== 'keyboard' || source.event.key !== 'Enter') {
      return
    }

    source.event.preventDefault()

    const { selectedBranch } = this.props
    if (selectedBranch !== null && selectedBranch.ref === branch.ref) {
      this.props.start()
    }
  }

  private onOperationChange = (operationId: string) => {
    if (!isIdMultiCommitOperation(operationId)) {
      return
    }

    const { dispatcher, repository } = this.props
    const { selectedBranch } = this.props
    switch (operationId) {
      case MultiCommitOperationKind.Merge:
        dispatcher.startMergeBranchOperation(repository, false, selectedBranch)
        break
      case MultiCommitOperationKind.Squash:
        dispatcher.startMergeBranchOperation(repository, true, selectedBranch)
        break
      case MultiCommitOperationKind.Rebase:
        dispatcher.showRebaseDialog(repository, selectedBranch)
        break
      case MultiCommitOperationKind.CherryPick:
      case MultiCommitOperationKind.Reorder:
        break
      default:
        assertNever(operationId, `Unknown operation value: ${operationId}`)
    }
  }

  private renderStatusPreview() {
    const { currentBranch, selectedBranch, children } = this.props

    if (selectedBranch == null || currentBranch.ref === selectedBranch.ref) {
      return null
    }

    return <div className="merge-status-component">{children}</div>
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

  public render() {
    const operations = getMergeOptions()
    const {
      selectedBranch,
      currentBranch,
      operation,
      dialogTitle,
      canStartOperation,
      submitButtonTooltip,
      start,
      onSelectionChanged,
    } = this.props

    return (
      <ModalHost
        id="choose-branch"
        onDismissed={this.props.onDismissed}
        onSubmit={start}
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                {dialogTitle}
              </Modal.Heading>
              <Button
                variant="ghost"
                size="sm"
                className="close"
                onPress={dismiss}
              >
                <span className="sr-only">关闭</span>
                <Octicon symbol={closeIcon} />
              </Button>
            </Modal.Header>
            <Form onSubmit={submit} onReset={dismiss}>
              <Fieldset>
                <Modal.Body className="dialog-content">
                  <BranchList
                    repository={this.props.repository}
                    allBranches={this.props.allBranches}
                    currentBranch={currentBranch}
                    defaultBranch={this.props.defaultBranch}
                    recentBranches={this.props.recentBranches}
                    filterText={this.state.filterText}
                    onFilterTextChanged={this.onFilterTextChanged}
                    selectedBranch={selectedBranch}
                    onSelectionChanged={onSelectionChanged}
                    canCreateNewBranch={false}
                    renderBranch={this.renderBranch}
                    getBranchAriaLabel={this.getBranchAriaLabel}
                    onItemClick={this.onItemClick}
                  />
                </Modal.Body>
                <Modal.Footer className="dialog-footer">
                  {this.renderStatusPreview()}
                  <ButtonGroup className="dropdown-select-button">
                    <Tooltip delay={400} isDisabled={!submitButtonTooltip}>
                      <Button
                        variant="primary"
                        className="button-component invoke-button"
                        type="submit"
                        isDisabled={!canStartOperation}
                        {...controlAttributes({
                          describedby: 'merge-status-preview',
                        })}
                      >
                        {operations.find(item => item.id === operation)?.label}
                      </Button>
                      <Tooltip.Content>{submitButtonTooltip}</Tooltip.Content>
                    </Tooltip>
                    <Dropdown>
                      <Button
                        type="button"
                        variant="primary"
                        className="button-component dropdown-button"
                        {...controlAttributes({ label: '合并方式' })}
                      >
                        <Octicon symbol={triangleDown} />
                      </Button>
                      <Dropdown.Popover
                        placement="bottom end"
                        className="operation-menu"
                      >
                        <Dropdown.Menu
                          key={operation}
                          selectionMode="single"
                          disallowEmptySelection
                          selectedKeys={[operation]}
                          onAction={value =>
                            this.onOperationChange(String(value))
                          }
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
                </Modal.Footer>
              </Fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }
}

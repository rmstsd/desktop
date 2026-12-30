import * as React from 'react'
import { Button, Dropdown, Flex, Form, Space, Typography } from 'antd'
import { assertNever } from '../../../lib/fatal-error'
import { IMatches } from '../../../lib/fuzzy-find'
import { Branch } from '../../../models/branch'
import { ComputedAction } from '../../../models/computed-action'
import {
  MultiCommitOperationKind,
  isIdMultiCommitOperation,
} from '../../../models/multi-commit-operation'
import { Repository } from '../../../models/repository'
import { BranchList, BranchListItem, IBranchListItem } from '../../branches'
import { getDefaultAriaLabelForBranch } from '../../branches/branch-renderer'
import { Dispatcher } from '../../dispatcher'
import { ActionStatusIcon } from '../../lib/action-status-icon'
import {
  desktopToken as token,
  getPanelPaddingBlock,
} from '../../lib/antd-theme'
import { ClickSource } from '../../lib/list'
import { getMergeOptions } from '../../lib/update-branch'
import { Octicon } from '../../octicons'
import { x as closeIcon, triangleDown } from '../../octicons/octicons.generated'
import { ModalHost } from '../../window/modal-host'

const operations = getMergeOptions()
const operationItems = operations.map(({ id, label, description }) => ({
  key: id,
  label: (
    <Flex className="choose-branch-method" vertical={true}>
      <Typography.Text strong={true}>{label}</Typography.Text>
      <Typography.Text type="secondary" style={{ whiteSpace: 'normal' }}>
        {description}
      </Typography.Text>
    </Flex>
  ),
}))

const statusColors = {
  [ComputedAction.Clean]: token.colorSuccess,
  [ComputedAction.Conflicts]: token.colorWarning,
  [ComputedAction.Invalid]: token.colorError,
  [ComputedAction.Loading]: token.colorTextSecondary,
}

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
  readonly status: { readonly kind: ComputedAction } | null
  readonly canStartOperation: boolean
  readonly start: () => void
  readonly onSelectionChanged: (selectedBranch: Branch | null) => void
}

export interface IChooseBranchDialogState {
  /** The filter text to use in the branch selector */
  readonly filterText: string
}

function BranchName({ name }: { readonly name: string }) {
  return (
    <Typography.Text
      ellipsis={{ tooltip: name }}
      style={{
        minWidth: 0,
        color: token.colorPrimary,
        fontSize: 'inherit',
        fontWeight: 'inherit',
        lineHeight: 'inherit',
      }}
    >
      {name}
    </Typography.Text>
  )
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
    if (
      operationId === this.props.operation ||
      !isIdMultiCommitOperation(operationId)
    ) {
      return
    }

    const { dispatcher, repository, selectedBranch } = this.props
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

  private renderTitle(label: string) {
    const { currentBranch, selectedBranch, operation } = this.props
    const isRebase = operation === MultiCommitOperationKind.Rebase
    if (!selectedBranch || selectedBranch.ref === currentBranch.ref) {
      return isRebase ? (
        <>
          选择 <BranchName name={currentBranch.name} /> 的变基目标分支
        </>
      ) : (
        <>
          选择要{label}到 <BranchName name={currentBranch.name} /> 的分支
        </>
      )
    }

    const source = isRebase ? currentBranch : selectedBranch
    const target = isRebase ? selectedBranch : currentBranch
    return (
      <>
        将 <BranchName name={source.name} /> {label}到{' '}
        <BranchName name={target.name} />
      </>
    )
  }

  private renderBranch = (
    item: IBranchListItem,
    matches: IMatches,
    authorDate: Date | undefined
  ) => {
    return (
      <BranchListItem
        branch={item.branch}
        matches={matches}
        authorDate={authorDate}
        isCurrentBranch={item.branch.ref === this.props.currentBranch.ref}
        isSelected={item.branch.ref === this.props.selectedBranch?.ref}
      />
    )
  }

  public render() {
    const {
      selectedBranch,
      currentBranch,
      operation,
      allBranches,
      status,
      canStartOperation,
      start,
      onSelectionChanged,
    } = this.props
    const label = operations.find(item => item.id === operation)?.label
    const isCurrent = currentBranch.ref === selectedBranch?.ref
    // Reserve space for the filter and up to three group headers. The virtual
    // list needs a bounded viewport even before it measures its first row.
    const visibleRows = Math.min(allBranches.length + 3, 12)
    const listHeight =
      token.controlHeight * (visibleRows + 1) + token.marginXXS * 2
    const paddingBlock = getPanelPaddingBlock(token.paddingSM)

    return (
      <ModalHost
        id="choose-branch"
        onDismissed={this.props.onDismissed}
        onSubmit={start}
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Flex
              className="dialog-header choose-branch-header"
              align="center"
              gap={token.marginXS}
              style={{
                paddingBlock,
                paddingInline: token.paddingLG,
                background: token.colorBgElevated,
              }}
            >
              <Typography.Title
                id={headingId}
                level={5}
                style={{
                  display: 'flex',
                  alignItems: 'baseline',
                  gap: token.marginXXS,
                  flex: 1,
                  minWidth: 0,
                  margin: 0,
                  whiteSpace: 'nowrap',
                }}
              >
                {this.renderTitle(label)}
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
            <Form
              className="choose-branch-form"
              layout="vertical"
              onFinish={() => submit()}
              onReset={dismiss}
            >
              <Flex
                className="dialog-content choose-branch-list"
                style={{
                  height: listHeight,
                  minWidth: 0,
                  minHeight: 0,
                  overflow: 'hidden',
                  marginInline: token.marginSM,
                  marginBottom: token.marginXS,
                }}
              >
                <BranchList
                  repository={this.props.repository}
                  allBranches={allBranches}
                  currentBranch={currentBranch}
                  defaultBranch={this.props.defaultBranch}
                  recentBranches={this.props.recentBranches}
                  filterText={this.state.filterText}
                  onFilterTextChanged={this.onFilterTextChanged}
                  selectedBranch={selectedBranch}
                  revealSelection={true}
                  onSelectionChanged={onSelectionChanged}
                  canCreateNewBranch={false}
                  renderBranch={this.renderBranch}
                  getBranchAriaLabel={getDefaultAriaLabelForBranch}
                  onItemClick={this.onItemClick}
                />
              </Flex>
              <Flex
                className="dialog-footer choose-branch-footer"
                align="center"
                justify="end"
                wrap={true}
                gap={token.marginXS}
                style={{
                  paddingBlock,
                  paddingInline: token.paddingLG,
                  background: token.colorBgLayout,
                  borderTop: `${token.lineWidth}px solid ${token.colorBorderSecondary}`,
                }}
              >
                <Flex
                  className="choose-branch-status"
                  align="center"
                  gap={token.marginXS}
                  style={{
                    flex: '1 1 20em',
                    minWidth: 0,
                    minHeight: token.fontSize * token.lineHeight,
                    color: status ? statusColors[status.kind] : undefined,
                  }}
                >
                  {!isCurrent && (
                    <ActionStatusIcon
                      status={status}
                      classNamePrefix="merge-status"
                    />
                  )}
                  <Typography.Text id="merge-status-preview">
                    {isCurrent ? '请选择其他分支。' : this.props.children}
                  </Typography.Text>
                </Flex>
                <Flex className="choose-branch-actions" gap={token.marginXS}>
                  <Button onClick={dismiss}>取消</Button>
                  <Space.Compact className="choose-branch-submit">
                    <Button
                      type="primary"
                      htmlType="submit"
                      disabled={!canStartOperation}
                    >
                      {label}
                    </Button>
                    <Dropdown
                      trigger={['click']}
                      placement="topRight"
                      menu={{
                        items: operationItems,
                        selectable: true,
                        selectedKeys: [operation],
                        onClick: ({ key }) => this.onOperationChange(key),
                      }}
                    >
                      <Button
                        title="切换操作方式"
                        icon={<Octicon symbol={triangleDown} />}
                      />
                    </Dropdown>
                  </Space.Compact>
                </Flex>
              </Flex>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }
}

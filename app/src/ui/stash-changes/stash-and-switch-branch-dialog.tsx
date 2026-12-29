import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { x as closeIcon } from '../octicons/octicons.generated'
import { Spinner } from '../lib/antd-ui/spinner'

import { Radio } from '../lib/antd-ui/radio'
import { Label } from '../lib/antd-ui/label'
import { RadioGroup } from '../lib/antd-ui/radio-group'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { Modal } from '../lib/antd-ui/modal'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button } from '../lib/antd-ui/button'
import * as React from 'react'

import { Repository } from '../../models/repository'
import { Dispatcher } from '../dispatcher'

import { Branch } from '../../models/branch'
import { UncommittedChangesStrategy } from '../../models/uncommitted-changes-strategy'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'
import { PopupType } from '../../models/popup'
import { startTimer } from '../lib/timing'

enum StashAction {
  StashOnCurrentBranch,
  MoveToNewBranch,
}

interface ISwitchBranchProps {
  readonly repository: Repository
  readonly dispatcher: Dispatcher
  readonly currentBranch: Branch

  /** The branch to checkout after the user selects a stash action */
  readonly branchToCheckout: Branch

  /** Whether `currentBranch` has an existing stash association */
  readonly hasAssociatedStash: boolean
  readonly onDismissed: () => void
}

interface ISwitchBranchState {
  readonly isStashingChanges: boolean
  readonly selectedStashAction: StashAction
  readonly currentBranchName: string
}

/**
 * Dialog that alerts users that their changes may be lost and offers them the
 * chance to stash them or potentially take them to another branch
 */
export class StashAndSwitchBranch extends React.Component<
  ISwitchBranchProps,
  ISwitchBranchState
> {
  public constructor(props: ISwitchBranchProps) {
    super(props)

    this.state = {
      isStashingChanges: false,
      selectedStashAction: StashAction.StashOnCurrentBranch,
      currentBranchName: props.currentBranch.name,
    }
  }

  public render() {
    const { isStashingChanges } = this.state
    return (
      <ModalHost
        id="stash-changes"
        onDismissed={this.props.onDismissed}
        onSubmit={this.onSubmit}
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                切换分支
              </Modal.Heading>
              {isStashingChanges && <Spinner className="icon" size="sm" />}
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
              <Fieldset
                render={props => (
                  <fieldset {...props} disabled={isStashingChanges} />
                )}
              >
                <Modal.Body className="dialog-content">
                  {this.renderStashActions()}
                  {this.renderStashOverwriteWarning()}
                </Modal.Body>
                <Modal.Footer className="dialog-footer">
                  <ButtonGroup className="button-group">
                    <Button
                      variant="secondary"
                      className="button-component"
                      type="reset"
                    >
                      取消
                    </Button>
                    <Button
                      variant="primary"
                      className="button-component"
                      type="submit"
                      isDisabled={isStashingChanges}
                    >
                      切换分支
                    </Button>
                  </ButtonGroup>
                </Modal.Footer>
              </Fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private renderStashOverwriteWarning() {
    if (
      !this.props.hasAssociatedStash ||
      this.state.selectedStashAction !== StashAction.StashOnCurrentBranch
    ) {
      return null
    }

    return (
      <div className="row-component branch-switch-stash-warning">
        <Octicon symbol={octicons.alert} /> 新贮藏将覆盖当前分支上已有的贮藏。
      </div>
    )
  }

  private renderStashActions() {
    const { branchToCheckout } = this.props
    const items = [
      {
        title: `将更改保留在 ${this.state.currentBranchName}`,
        description: '更改将贮藏在当前分支上，切回此分支后可以恢复。',
        key: StashAction.StashOnCurrentBranch,
      },
      {
        title: `将更改带到 ${branchToCheckout.name}`,
        description: '切换分支后，你可以在目标分支上继续编辑这些更改。',
        key: StashAction.MoveToNewBranch,
      },
    ]

    return (
      <div className="row-component branch-switch-changes-options">
        <Fieldset className="vertical-segmented-control">
          <Fieldset.Legend id="vertical-segment-control-label">
            当前分支有未提交的更改。你想如何处理？
          </Fieldset.Legend>
          <RadioGroup
            className="vertical-segmented-control"
            value={String(this.state.selectedStashAction)}
            onChange={value => {
              const selected = items.find(
                option => String(option.key) === value
              )
              if (selected !== undefined) {
                this.onSelectionChanged(selected.key)
              }
            }}
          >
            {items.map(item => (
              <Radio
                className="radio-button-component"
                key={item.key}
                value={String(item.key)}
                inputRef={input => {
                  if (input)
                    input.tabIndex =
                      item.key === this.state.selectedStashAction ? 0 : -1
                }}
              >
                <Radio.Content
                  onDoubleClick={event =>
                    event.currentTarget.closest('form')?.requestSubmit()
                  }
                >
                  <Radio.Control>
                    <Radio.Indicator />
                  </Radio.Control>
                  <Label>
                    <div className="title">{item.title}</div>
                    {'description' in item && item.description && (
                      <p>{item.description}</p>
                    )}
                  </Label>
                </Radio.Content>
              </Radio>
            ))}
          </RadioGroup>
        </Fieldset>
      </div>
    )
  }

  private onSelectionChanged = (action: StashAction) => {
    this.setState({ selectedStashAction: action })
  }

  private onSubmit = async () => {
    const { repository, branchToCheckout, dispatcher, hasAssociatedStash } =
      this.props
    const { selectedStashAction } = this.state

    if (
      selectedStashAction === StashAction.StashOnCurrentBranch &&
      hasAssociatedStash
    ) {
      dispatcher.showPopup({
        type: PopupType.ConfirmOverwriteStash,
        repository,
        branchToCheckout,
      })
      return
    }

    this.setState({ isStashingChanges: true })

    const timer = startTimer('stash and checkout', repository)
    try {
      if (selectedStashAction === StashAction.StashOnCurrentBranch) {
        await dispatcher.checkoutBranch(
          repository,
          branchToCheckout,
          UncommittedChangesStrategy.StashOnCurrentBranch
        )
      } else if (selectedStashAction === StashAction.MoveToNewBranch) {
        // attempt to checkout the branch without creating a stash entry
        await dispatcher.checkoutBranch(
          repository,
          branchToCheckout,
          UncommittedChangesStrategy.MoveToNewBranch
        )
      }
    } finally {
      timer.done()
      this.setState({ isStashingChanges: false }, () => {
        this.props.onDismissed()
      })
    }
  }
}

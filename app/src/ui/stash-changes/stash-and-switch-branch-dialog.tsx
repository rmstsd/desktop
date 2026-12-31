import { Button, Flex, Form, Radio, Spin, Typography } from 'antd'
import { dialogStyles, formStyles } from '../lib/antd-theme'
import { ModalHost } from '../window/modal-host'

import { x as closeIcon } from '../octicons/octicons.generated'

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
            <Flex className="dialog-header" style={dialogStyles.header}>
              <Typography.Title
                id={headingId}
                level={4}
                style={dialogStyles.heading}
              >
                切换分支
              </Typography.Title>
              {isStashingChanges && <Spin size="small" />}
              <Button
                type="text"
                size="small"
                className="close"
                onClick={dismiss}
              >
                <span className="sr-only">关闭</span>
                <Octicon symbol={closeIcon} />
              </Button>
            </Flex>
            <Form layout="vertical" onFinish={() => submit()} onReset={dismiss}>
              <fieldset
                disabled={isStashingChanges}
                style={formStyles.fieldset}
              >
                <Flex
                  className="dialog-content"
                  vertical
                  style={dialogStyles.body}
                >
                  {this.renderStashActions()}
                  {this.renderStashOverwriteWarning()}
                </Flex>
                <Flex className="dialog-footer" style={dialogStyles.footer}>
                  <Button htmlType="reset">取消</Button>
                  <Button
                    type="primary"
                    htmlType="submit"
                    disabled={isStashingChanges}
                  >
                    切换分支
                  </Button>
                </Flex>
              </fieldset>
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
        <fieldset
          className="vertical-segmented-control"
          style={formStyles.fieldset}
        >
          <legend id="vertical-segment-control-label" style={formStyles.legend}>
            当前分支有未提交的更改。你想如何处理？
          </legend>
          <Radio.Group
            className="vertical-segmented-control"
            value={this.state.selectedStashAction}
            onChange={event => this.onSelectionChanged(event.target.value)}
          >
            {items.map(item => (
              <Radio
                className="radio-button-component"
                key={item.key}
                value={item.key}
                tabIndex={item.key === this.state.selectedStashAction ? 0 : -1}
              >
                <div className="title">{item.title}</div>
                {'description' in item && item.description && (
                  <p>{item.description}</p>
                )}
              </Radio>
            ))}
          </Radio.Group>
        </fieldset>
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

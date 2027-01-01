import { Checkbox, Flex, Radio } from 'antd'
import { dialogStyles } from '../lib/antd-theme'
import { controlAttributes } from '../lib/aria-types'

import * as React from 'react'
import { UncommittedChangesStrategy } from '../../models/uncommitted-changes-strategy'

import { assertNever } from '../../lib/fatal-error'

interface IPromptsPreferencesProps {
  readonly confirmRepositoryRemoval: boolean
  readonly confirmDiscardChanges: boolean
  readonly confirmDiscardChangesPermanently: boolean
  readonly confirmDiscardStash: boolean
  readonly confirmCheckoutCommit: boolean
  readonly confirmForcePush: boolean
  readonly confirmUndoCommit: boolean
  readonly askForConfirmationOnCommitFilteredChanges: boolean
  readonly confirmWorktreeRemoval: boolean
  readonly showCommitLengthWarning: boolean
  readonly uncommittedChangesStrategy: UncommittedChangesStrategy
  readonly onConfirmDiscardChangesChanged: (checked: boolean) => void
  readonly onConfirmDiscardChangesPermanentlyChanged: (checked: boolean) => void
  readonly onConfirmDiscardStashChanged: (checked: boolean) => void
  readonly onConfirmCheckoutCommitChanged: (checked: boolean) => void
  readonly onConfirmRepositoryRemovalChanged: (checked: boolean) => void
  readonly onConfirmForcePushChanged: (checked: boolean) => void
  readonly onConfirmUndoCommitChanged: (checked: boolean) => void
  readonly onShowCommitLengthWarningChanged: (checked: boolean) => void
  readonly onUncommittedChangesStrategyChanged: (
    value: UncommittedChangesStrategy
  ) => void
  readonly onAskForConfirmationOnCommitFilteredChanges: (value: boolean) => void
  readonly onConfirmWorktreeRemovalChanged: (checked: boolean) => void
}

interface IPromptsPreferencesState {
  readonly confirmRepositoryRemoval: boolean
  readonly confirmDiscardChanges: boolean
  readonly confirmDiscardChangesPermanently: boolean
  readonly confirmDiscardStash: boolean
  readonly confirmCheckoutCommit: boolean
  readonly confirmForcePush: boolean
  readonly confirmUndoCommit: boolean
  readonly askForConfirmationOnCommitFilteredChanges: boolean
  readonly confirmWorktreeRemoval: boolean
  readonly uncommittedChangesStrategy: UncommittedChangesStrategy
}

export class Prompts extends React.Component<
  IPromptsPreferencesProps,
  IPromptsPreferencesState
> {
  public constructor(props: IPromptsPreferencesProps) {
    super(props)

    this.state = {
      confirmRepositoryRemoval: this.props.confirmRepositoryRemoval,
      confirmDiscardChanges: this.props.confirmDiscardChanges,
      confirmDiscardChangesPermanently:
        this.props.confirmDiscardChangesPermanently,
      confirmDiscardStash: this.props.confirmDiscardStash,
      confirmCheckoutCommit: this.props.confirmCheckoutCommit,
      confirmForcePush: this.props.confirmForcePush,
      confirmUndoCommit: this.props.confirmUndoCommit,
      uncommittedChangesStrategy: this.props.uncommittedChangesStrategy,
      askForConfirmationOnCommitFilteredChanges:
        this.props.askForConfirmationOnCommitFilteredChanges,
      confirmWorktreeRemoval: this.props.confirmWorktreeRemoval,
    }
  }

  private onConfirmDiscardChangesChanged = (value: boolean) => {
    this.setState({ confirmDiscardChanges: value })
    this.props.onConfirmDiscardChangesChanged(value)
  }

  private onConfirmDiscardChangesPermanentlyChanged = (value: boolean) => {
    this.setState({ confirmDiscardChangesPermanently: value })
    this.props.onConfirmDiscardChangesPermanentlyChanged(value)
  }

  private onConfirmDiscardStashChanged = (value: boolean) => {
    this.setState({ confirmDiscardStash: value })
    this.props.onConfirmDiscardStashChanged(value)
  }

  private onConfirmCheckoutCommitChanged = (value: boolean) => {
    this.setState({ confirmCheckoutCommit: value })
    this.props.onConfirmCheckoutCommitChanged(value)
  }

  private onConfirmForcePushChanged = (value: boolean) => {
    this.setState({ confirmForcePush: value })
    this.props.onConfirmForcePushChanged(value)
  }

  private onConfirmUndoCommitChanged = (value: boolean) => {
    this.setState({ confirmUndoCommit: value })
    this.props.onConfirmUndoCommitChanged(value)
  }

  private onAskForConfirmationOnCommitFilteredChanges = (value: boolean) => {
    this.setState({ askForConfirmationOnCommitFilteredChanges: value })
    this.props.onAskForConfirmationOnCommitFilteredChanges(value)
  }

  private onConfirmWorktreeRemovalChanged = (value: boolean) => {
    this.setState({ confirmWorktreeRemoval: value })
    this.props.onConfirmWorktreeRemovalChanged(value)
  }

  private onConfirmRepositoryRemovalChanged = (value: boolean) => {
    this.setState({ confirmRepositoryRemoval: value })
    this.props.onConfirmRepositoryRemovalChanged(value)
  }

  private onUncommittedChangesStrategyChanged = (
    value: UncommittedChangesStrategy
  ) => {
    this.setState({ uncommittedChangesStrategy: value })
    this.props.onUncommittedChangesStrategyChanged(value)
  }

  private renderSwitchBranchOptionLabel = (key: UncommittedChangesStrategy) => {
    switch (key) {
      case UncommittedChangesStrategy.AskForConfirmation:
        return '询问我如何处理这些更改'
      case UncommittedChangesStrategy.MoveToNewBranch:
        return '始终将更改带到新分支'
      case UncommittedChangesStrategy.StashOnCurrentBranch:
        return '始终贮藏更改并保留在当前分支'
      default:
        return assertNever(key, `Unknown uncommitted changes strategy: ${key}`)
    }
  }

  private renderSwitchBranchOptions = () => {
    const options = [
      UncommittedChangesStrategy.AskForConfirmation,
      UncommittedChangesStrategy.MoveToNewBranch,
      UncommittedChangesStrategy.StashOnCurrentBranch,
    ]

    const selectedKey =
      options.find(o => o === this.state.uncommittedChangesStrategy) ??
      UncommittedChangesStrategy.AskForConfirmation

    return (
      <div className="advanced-section preferences-branch-switch-prompts">
        <h2 id="switch-branch-heading">切换分支时，如果我有未提交的更改…</h2>

        <Radio.Group
          value={selectedKey}
          {...controlAttributes({ labelledby: 'switch-branch-heading' })}
          onChange={event =>
            this.onUncommittedChangesStrategyChanged(event.target.value)
          }
        >
          {options.map(key => (
            <Radio
              className="radio-button-component"
              key={key}
              value={key}
              tabIndex={key === selectedKey ? 0 : -1}
            >
              {this.renderSwitchBranchOptionLabel(key)}
            </Radio>
          ))}
        </Radio.Group>
      </div>
    )
  }

  private renderCommittingFilteredChangesPrompt = () => {
    return (
      <Checkbox
        className="checkbox-component"
        checked={this.state.askForConfirmationOnCommitFilteredChanges}
        onChange={event =>
          this.onAskForConfirmationOnCommitFilteredChanges(event.target.checked)
        }
      >
        提交被筛选条件隐藏的更改
      </Checkbox>
    )
  }

  public render() {
    return (
      <Flex className="dialog-content" vertical style={dialogStyles.body}>
        <div className="advanced-section preferences-confirmation-prompts">
          <h2 id="show-confirm-dialog-heading">
            执行以下操作前显示确认对话框…
          </h2>
          <div
            className="preferences-confirmation-options"
            role="group"
            aria-labelledby="show-confirm-dialog-heading"
          >
            <Checkbox
              className="checkbox-component"
              checked={this.state.confirmRepositoryRemoval}
              onChange={event =>
                this.onConfirmRepositoryRemovalChanged(event.target.checked)
              }
            >
              从列表中移除仓库
            </Checkbox>
            <Checkbox
              className="checkbox-component"
              checked={this.state.confirmDiscardChanges}
              onChange={event =>
                this.onConfirmDiscardChangesChanged(event.target.checked)
              }
            >
              丢弃更改
            </Checkbox>
            <Checkbox
              className="checkbox-component"
              checked={this.state.confirmDiscardChangesPermanently}
              onChange={event =>
                this.onConfirmDiscardChangesPermanentlyChanged(
                  event.target.checked
                )
              }
            >
              永久丢弃更改
            </Checkbox>
            <Checkbox
              className="checkbox-component"
              checked={this.state.confirmDiscardStash}
              onChange={event =>
                this.onConfirmDiscardStashChanged(event.target.checked)
              }
            >
              丢弃贮藏
            </Checkbox>
            <Checkbox
              className="checkbox-component"
              checked={this.state.confirmCheckoutCommit}
              onChange={event =>
                this.onConfirmCheckoutCommitChanged(event.target.checked)
              }
            >
              检出提交
            </Checkbox>
            <Checkbox
              className="checkbox-component"
              checked={this.state.confirmForcePush}
              onChange={event =>
                this.onConfirmForcePushChanged(event.target.checked)
              }
            >
              强制推送
            </Checkbox>
            <Checkbox
              className="checkbox-component"
              checked={this.state.confirmUndoCommit}
              onChange={event =>
                this.onConfirmUndoCommitChanged(event.target.checked)
              }
            >
              撤销提交
            </Checkbox>
            <Checkbox
              className="checkbox-component"
              checked={this.state.confirmWorktreeRemoval}
              onChange={event =>
                this.onConfirmWorktreeRemovalChanged(event.target.checked)
              }
            >
              移除工作树
            </Checkbox>
            {this.renderCommittingFilteredChangesPrompt()}
          </div>
        </div>
        {this.renderSwitchBranchOptions()}
        <div className="advanced-section preferences-commit-length">
          <h2>提交长度</h2>
          <Checkbox
            className="checkbox-component"
            checked={this.props.showCommitLengthWarning}
            onChange={event =>
              this.props.onShowCommitLengthWarningChanged(event.target.checked)
            }
          >
            显示提交长度警告
          </Checkbox>
        </div>
      </Flex>
    )
  }
}

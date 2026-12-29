import { Radio } from '../lib/antd-ui/radio'
import { Label } from '../lib/antd-ui/label'
import { RadioGroup } from '../lib/antd-ui/radio-group'
import { controlAttributes } from '../lib/aria-types'
import { Checkbox } from '../lib/antd-ui/checkbox'
import { Modal } from '../lib/antd-ui/modal'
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

  private onShowCommitLengthWarningChanged = (checked: boolean) => {
    this.props.onShowCommitLengthWarningChanged(checked)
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

        <RadioGroup
          value={String(selectedKey)}
          onChange={value => {
            const selected = options.find(option => String(option) === value)
            if (selected !== undefined) {
              this.onUncommittedChangesStrategyChanged(selected)
            }
          }}
          {...controlAttributes({ labelledby: 'switch-branch-heading' })}
        >
          {options.map(key => (
            <Radio
              className="radio-button-component"
              key={key}
              value={String(key)}
              inputRef={input => {
                if (input) input.tabIndex = key === selectedKey ? 0 : -1
              }}
            >
              <Radio.Content>
                <Radio.Control>
                  <Radio.Indicator />
                </Radio.Control>
                <Label>{this.renderSwitchBranchOptionLabel(key)}</Label>
              </Radio.Content>
            </Radio>
          ))}
        </RadioGroup>
      </div>
    )
  }

  private renderCommittingFilteredChangesPrompt = () => {
    return (
      <Checkbox
        className="checkbox-component"
        isSelected={this.state.askForConfirmationOnCommitFilteredChanges}
        onChange={this.onAskForConfirmationOnCommitFilteredChanges}
        onDoubleClick={event => event.stopPropagation()}
      >
        <Checkbox.Content>
          <Checkbox.Control>
            <Checkbox.Indicator />
          </Checkbox.Control>
          <Label>提交被筛选条件隐藏的更改</Label>
        </Checkbox.Content>
      </Checkbox>
    )
  }

  public render() {
    return (
      <Modal.Body className="dialog-content">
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
              isSelected={this.state.confirmRepositoryRemoval}
              onChange={this.onConfirmRepositoryRemovalChanged}
              onDoubleClick={event => event.stopPropagation()}
            >
              <Checkbox.Content>
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                <Label>移除仓库</Label>
              </Checkbox.Content>
            </Checkbox>
            <Checkbox
              className="checkbox-component"
              isSelected={this.state.confirmDiscardChanges}
              onChange={this.onConfirmDiscardChangesChanged}
              onDoubleClick={event => event.stopPropagation()}
            >
              <Checkbox.Content>
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                <Label>丢弃更改</Label>
              </Checkbox.Content>
            </Checkbox>
            <Checkbox
              className="checkbox-component"
              isSelected={this.state.confirmDiscardChangesPermanently}
              onChange={this.onConfirmDiscardChangesPermanentlyChanged}
              onDoubleClick={event => event.stopPropagation()}
            >
              <Checkbox.Content>
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                <Label>永久丢弃更改</Label>
              </Checkbox.Content>
            </Checkbox>
            <Checkbox
              className="checkbox-component"
              isSelected={this.state.confirmDiscardStash}
              onChange={this.onConfirmDiscardStashChanged}
              onDoubleClick={event => event.stopPropagation()}
            >
              <Checkbox.Content>
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                <Label>丢弃贮藏</Label>
              </Checkbox.Content>
            </Checkbox>
            <Checkbox
              className="checkbox-component"
              isSelected={this.state.confirmCheckoutCommit}
              onChange={this.onConfirmCheckoutCommitChanged}
              onDoubleClick={event => event.stopPropagation()}
            >
              <Checkbox.Content>
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                <Label>检出提交</Label>
              </Checkbox.Content>
            </Checkbox>
            <Checkbox
              className="checkbox-component"
              isSelected={this.state.confirmForcePush}
              onChange={this.onConfirmForcePushChanged}
              onDoubleClick={event => event.stopPropagation()}
            >
              <Checkbox.Content>
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                <Label>强制推送</Label>
              </Checkbox.Content>
            </Checkbox>
            <Checkbox
              className="checkbox-component"
              isSelected={this.state.confirmUndoCommit}
              onChange={this.onConfirmUndoCommitChanged}
              onDoubleClick={event => event.stopPropagation()}
            >
              <Checkbox.Content>
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                <Label>撤销提交</Label>
              </Checkbox.Content>
            </Checkbox>
            <Checkbox
              className="checkbox-component"
              isSelected={this.state.confirmWorktreeRemoval}
              onChange={this.onConfirmWorktreeRemovalChanged}
              onDoubleClick={event => event.stopPropagation()}
            >
              <Checkbox.Content>
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                <Label>移除工作树</Label>
              </Checkbox.Content>
            </Checkbox>
            {this.renderCommittingFilteredChangesPrompt()}
          </div>
        </div>
        {this.renderSwitchBranchOptions()}
        <div className="advanced-section preferences-commit-length">
          <h2>提交长度</h2>
          <Checkbox
            className="checkbox-component"
            isSelected={this.props.showCommitLengthWarning}
            onChange={this.onShowCommitLengthWarningChanged}
            onDoubleClick={event => event.stopPropagation()}
          >
            <Checkbox.Content>
              <Checkbox.Control>
                <Checkbox.Indicator />
              </Checkbox.Control>
              <Label>显示提交长度警告</Label>
            </Checkbox.Content>
          </Checkbox>
        </div>
      </Modal.Body>
    )
  }
}

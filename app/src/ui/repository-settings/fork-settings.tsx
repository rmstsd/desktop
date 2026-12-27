import { Radio } from '../lib/antd-ui/radio'
import { Label } from '../lib/antd-ui/label'
import { RadioGroup } from '../lib/antd-ui/radio-group'
import { controlAttributes } from '../lib/aria-types'
import { Modal } from '../lib/antd-ui/modal'
import * as React from 'react'

import { ForkContributionTarget } from '../../models/workflow-preferences'
import { RepositoryWithForkedGitHubRepository } from '../../models/repository'
import { ForkSettingsDescription } from './fork-contribution-target-description'
import { ForkLabel } from '../forks/fork-label'

import { assertNever } from '../../lib/fatal-error'

interface IForkSettingsProps {
  readonly forkContributionTarget: ForkContributionTarget
  readonly repository: RepositoryWithForkedGitHubRepository
  readonly onForkContributionTargetChanged: (
    forkContributionTarget: ForkContributionTarget
  ) => void
}

/** A view for creating or modifying the repository's gitignore file */
export class ForkSettings extends React.Component<IForkSettingsProps, {}> {
  private renderForkOptionsLabel = (key: ForkContributionTarget) => {
    switch (key) {
      case ForkContributionTarget.Parent:
        return '向上游仓库贡献代码'
      case ForkContributionTarget.Self:
        return '用于个人开发'
      default:
        return assertNever(key, `Unknown fork contribution target: ${key}`)
    }
  }

  public render() {
    const options = [ForkContributionTarget.Parent, ForkContributionTarget.Self]
    const selectionOption =
      options.find(o => o === this.props.forkContributionTarget) ??
      ForkContributionTarget.Parent

    return (
      <Modal.Body className="dialog-content">
        <h2 id="fork-usage-heading">
          你打算如何使用这个
          <ForkLabel />？
        </h2>

        <RadioGroup
          value={String(selectionOption)}
          onChange={value => {
            const selected = options.find(option => String(option) === value)
            if (selected !== undefined) {
              this.onForkContributionTargetChanged(selected)
            }
          }}
          {...controlAttributes({ labelledby: 'fork-usage-heading' })}
        >
          {options.map(key => (
            <Radio
              className="radio-button-component"
              key={key}
              value={String(key)}
              inputRef={input => {
                if (input) input.tabIndex = key === selectionOption ? 0 : -1
              }}
            >
              <Radio.Content>
                <Radio.Control>
                  <Radio.Indicator />
                </Radio.Control>
                <Label>{this.renderForkOptionsLabel(key)}</Label>
              </Radio.Content>
            </Radio>
          ))}
        </RadioGroup>

        <ForkSettingsDescription
          repository={this.props.repository}
          forkContributionTarget={this.props.forkContributionTarget}
        />
      </Modal.Body>
    )
  }

  private onForkContributionTargetChanged = (value: ForkContributionTarget) => {
    this.props.onForkContributionTargetChanged(value)
  }
}

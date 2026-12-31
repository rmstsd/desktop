import { Flex, Radio } from 'antd'
import { dialogStyles } from '../lib/antd-theme'
import { controlAttributes } from '../lib/aria-types'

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
      <Flex className="dialog-content" vertical style={dialogStyles.body}>
        <h2 id="fork-usage-heading">
          你打算如何使用这个
          <ForkLabel />？
        </h2>

        <Radio.Group
          value={selectionOption}
          {...controlAttributes({ labelledby: 'fork-usage-heading' })}
          onChange={event =>
            this.props.onForkContributionTargetChanged(event.target.value)
          }
        >
          {options.map(key => (
            <Radio
              className="radio-button-component"
              key={key}
              value={key}
              tabIndex={key === selectionOption ? 0 : -1}
            >
              {this.renderForkOptionsLabel(key)}
            </Radio>
          ))}
        </Radio.Group>

        <ForkSettingsDescription
          repository={this.props.repository}
          forkContributionTarget={this.props.forkContributionTarget}
        />
      </Flex>
    )
  }
}

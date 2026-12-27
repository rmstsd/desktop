import { Label } from '../lib/antd-ui/label'
import * as React from 'react'
import { GitHubRepository } from '../../models/github-repository'
import {
  RepoRulesMetadataFailure,
  RepoRulesMetadataFailures,
} from '../../models/repo-rules'
import { RepoRulesetsForBranchLink } from './repo-rulesets-for-branch-link'
import { RepoRulesetLink } from './repo-ruleset-link'

interface IRepoRulesMetadataFailureListProps {
  readonly repository: GitHubRepository
  readonly branch: string
  readonly failures: RepoRulesMetadataFailures

  /**
   * Text that will come before the standard text, should be the name of the rule
   * that's being checked. For example, "The email in your global Git config" or
   * "This commit message".
   */
  readonly leadingText: string | React.JSX.Element
}

/**
 * Returns a standard message for failed repo metadata rules.
 */
export class RepoRulesMetadataFailureList extends React.Component<IRepoRulesMetadataFailureListProps> {
  public render() {
    const { repository, branch, failures, leadingText } = this.props

    const totalFails = failures.failed.length + failures.bypassed.length
    return (
      <div className="repo-rules-failure-list-component">
        <p>
          {leadingText}不符合 {totalFails} 项规则。
          {failures.status === 'bypass' && '你可以绕过这些限制，请谨慎操作。'}
          <RepoRulesetsForBranchLink repository={repository} branch={branch}>
            查看此分支的所有规则集
          </RepoRulesetsForBranchLink>
        </p>
        {this.renderRuleFailureList(failures.failed, 'failed')}
        {this.renderRuleFailureList(failures.bypassed, 'bypassed')}
      </div>
    )
  }

  private renderRuleFailureList(
    failures: RepoRulesMetadataFailure[],
    status: 'failed' | 'bypassed'
  ) {
    if (failures.length === 0) {
      return null
    }
    const labelId = `repo-rule-list-label-${status}`
    return (
      <div className="repo-rule-list">
        <Label id={labelId}>
          {status === 'failed' ? '未通过的规则' : '可绕过的规则'}
        </Label>
        <ul aria-labelledby={labelId}>
          {failures.map(f => (
            <li key={`${f.description}-${f.rulesetId}`}>
              <RepoRulesetLink
                repository={this.props.repository}
                rulesetId={f.rulesetId}
              >
                {f.description}
              </RepoRulesetLink>
            </li>
          ))}
        </ul>
      </div>
    )
  }
}

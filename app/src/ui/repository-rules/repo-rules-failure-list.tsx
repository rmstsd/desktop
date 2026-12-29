import { Flex, Tooltip, Typography } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import { List } from '../lib/list'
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

/** Returns a standard message for failed repo metadata rules. */
export function RepoRulesMetadataFailureList({
  repository,
  branch,
  failures,
  leadingText,
}: IRepoRulesMetadataFailureListProps) {
  const totalFails = failures.failed.length + failures.bypassed.length
  return (
    <Flex
      vertical
      className="repo-rules-failure-list-component"
      gap={token.marginXS}
    >
      <div className="repo-rule-failure-summary">
        {leadingText}不符合 {totalFails} 项规则。
        {failures.status === 'bypass' && '你可以绕过这些限制，请谨慎操作。'}
        <RepoRulesetsForBranchLink repository={repository} branch={branch}>
          查看此分支的所有规则集
        </RepoRulesetsForBranchLink>
      </div>
      <RuleFailures
        repository={repository}
        failures={failures.failed}
        label="未通过的规则"
      />
      <RuleFailures
        repository={repository}
        failures={failures.bypassed}
        label="可绕过的规则"
      />
    </Flex>
  )
}

const descriptionHeight = Math.ceil(token.fontSize * token.lineHeight * 2)
const ruleHeight = descriptionHeight + token.paddingXS

function RuleFailures({
  failures,
  repository,
  label,
}: {
  readonly failures: ReadonlyArray<RepoRulesMetadataFailure>
  readonly repository: GitHubRepository
  readonly label: string
}) {
  const [focused, setFocused] = React.useState<number>()
  if (failures.length === 0) {
    return null
  }

  return (
    <div className="repo-rule-list" style={{ minWidth: 0 }}>
      <Typography.Text strong>{label}</Typography.Text>
      <div
        className="repo-rule-list-viewport"
        style={{
          height: Math.min(failures.length, 4) * ruleHeight,
          maxHeight: '25vh',
        }}
      >
        <List
          role="list"
          rowCount={failures.length}
          rowHeight={ruleHeight}
          selectedRows={
            focused !== undefined && focused < failures.length ? [focused] : []
          }
          onSelectedRowChanged={setFocused}
          onRowFocus={setFocused}
          onRowClick={(_, source) => {
            if (
              source.kind === 'keyboard' &&
              source.event.target === source.event.currentTarget &&
              source.event.target instanceof HTMLElement
            ) {
              source.event.target.querySelector('a')?.click()
            }
          }}
          rowRenderer={index => {
            const { rulesetId, description } = failures[index]
            return (
              <Tooltip title={description} mouseEnterDelay={0.4}>
                <div
                  key={rulesetId}
                  className="repo-rule-description"
                  style={{
                    width: '100%',
                    paddingRight: token.paddingSM,
                    maxHeight: descriptionHeight,
                    overflow: 'hidden',
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    whiteSpace: 'normal',
                    overflowWrap: 'anywhere',
                  }}
                >
                  <RepoRulesetLink
                    repository={repository}
                    rulesetId={rulesetId}
                  >
                    {description}
                  </RepoRulesetLink>
                </div>
              </Tooltip>
            )
          }}
        />
      </div>
    </div>
  )
}

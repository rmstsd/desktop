import { Typography } from 'antd'
import { openExternalLink } from '../lib/open-external-link'
import * as React from 'react'
import { GitHubRepository } from '../../models/github-repository'

interface IRepoRulesetsForBranchLinkProps {
  readonly children?: React.ReactNode

  readonly repository: GitHubRepository | null
  readonly branch: string | null
}

/**
 * Returns a LinkButton to the rulesets page for the given repository and branch. Returns
 * the raw children with no link if the repository or branch are null.
 */
export class RepoRulesetsForBranchLink extends React.Component<
  IRepoRulesetsForBranchLinkProps,
  {}
> {
  public render() {
    const { repository, branch, children } = this.props

    if (!repository || !branch) {
      return children
    }

    const link = `${repository.htmlURL}/rules/?ref=${encodeURIComponent(
      'refs/heads/' + branch
    )}`

    return (
      <Typography.Link href={link} onClick={openExternalLink}>
        {children}
      </Typography.Link>
    )
  }
}

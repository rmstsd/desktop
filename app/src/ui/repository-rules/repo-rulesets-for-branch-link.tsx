import { Link } from '../lib/antd-ui/link'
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
      <Link
        href={link}
        className="link-button-component repo-rulesets-for-branch-link"
        onClick={openExternalLink}
      >
        {children}
      </Link>
    )
  }
}

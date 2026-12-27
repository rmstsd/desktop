import { Link } from '../lib/antd-ui/link'
import { openExternalLink } from '../lib/open-external-link'
import * as React from 'react'
import { GitHubRepository } from '../../models/github-repository'

interface IRepoRulesetLinkProps {
  readonly children?: React.ReactNode

  readonly repository: GitHubRepository
  readonly rulesetId: number
}

/**
 * Returns a LinkButton to the webpage for the ruleset with the
 * provided ID within the provided repo.
 */
export class RepoRulesetLink extends React.Component<
  IRepoRulesetLinkProps,
  {}
> {
  public render() {
    const { repository, rulesetId, children } = this.props

    const link = `${repository.htmlURL}/rules/${rulesetId}`

    return (
      <Link
        href={link}
        className="link-button-component repo-ruleset-link"
        onClick={openExternalLink}
      >
        {children}
      </Link>
    )
  }
}

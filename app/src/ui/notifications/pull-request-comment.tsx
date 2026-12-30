import * as React from 'react'

import { PullRequest } from '../../models/pull-request'
import { Dispatcher } from '../dispatcher'
import { RepositoryWithGitHubRepository } from '../../models/repository'

import { IAPIComment } from '../../lib/api'
import { getPullRequestReviewStateIcon } from './pull-request-review-helpers'
import { PullRequestCommentLike } from './pull-request-comment-like'
import { Account } from '../../models/account'

interface IPullRequestCommentProps {
  readonly dispatcher: Dispatcher
  readonly repository: RepositoryWithGitHubRepository
  readonly pullRequest: PullRequest
  readonly comment: IAPIComment

  readonly underlineLinks: boolean

  /**
   * Whether or not the dialog should offer to switch to the PR's repository or
   * to checkout the PR branch when applicable (e.g. non-approved reviews).
   */
  readonly shouldCheckoutBranch: boolean
  readonly shouldChangeRepository: boolean

  readonly onSubmit: () => void
  readonly onDismissed: () => void

  readonly accounts: ReadonlyArray<Account>
}

interface IPullRequestCommentState {
  readonly switchingToPullRequest: boolean
}

/**
 * Dialog to show a pull request comment.
 */
export class PullRequestComment extends React.Component<
  IPullRequestCommentProps,
  IPullRequestCommentState
> {
  public constructor(props: IPullRequestCommentProps) {
    super(props)

    this.state = {
      switchingToPullRequest: false,
    }
  }

  public render() {
    const {
      dispatcher,
      repository,
      pullRequest,
      comment,
      onSubmit,
      onDismissed,
      accounts,
    } = this.props

    const icon = getPullRequestReviewStateIcon('COMMENTED')

    return (
      <PullRequestCommentLike
        id="pull-request-comment"
        dispatcher={dispatcher}
        repository={repository}
        pullRequest={pullRequest}
        eventDate={new Date(comment.created_at)}
        eventVerb="评论了"
        eventIconSymbol={icon.symbol}
        eventIconClass={icon.className}
        externalURL={comment.html_url}
        user={comment.user}
        body={comment.body}
        switchingToPullRequest={this.state.switchingToPullRequest}
        switchButtonTitle={this.getSwitchButtonTitle()}
        onConfirm={this.onSubmit}
        onSubmit={onSubmit}
        onDismissed={onDismissed}
        underlineLinks={this.props.underlineLinks}
        accounts={accounts}
      />
    )
  }

  private getSwitchButtonTitle() {
    if (this.props.shouldChangeRepository) {
      return '切换到对应仓库和拉取请求'
    }
    return this.props.shouldCheckoutBranch ? '切换到拉取请求' : undefined
  }

  private onSubmit = async (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault()

    const {
      dispatcher,
      repository,
      pullRequest,
      shouldChangeRepository,
      shouldCheckoutBranch,
    } = this.props

    if (shouldChangeRepository || shouldCheckoutBranch) {
      this.setState({ switchingToPullRequest: true })
      await dispatcher.selectRepository(repository)
      await dispatcher.checkoutPullRequest(repository, pullRequest)
      this.setState({ switchingToPullRequest: false })

      dispatcher.incrementMetric(
        'pullRequestCommentDialogSwitchToPullRequestCount'
      )
    }

    this.props.onDismissed()
  }
}

import * as React from 'react'

import { PullRequest } from '../../models/pull-request'
import { Dispatcher } from '../dispatcher'
import { RepositoryWithGitHubRepository } from '../../models/repository'
import {
  getPullRequestReviewStateIcon,
  getVerbForPullRequestReview,
} from './pull-request-review-helpers'

import { ValidNotificationPullRequestReview } from '../../lib/valid-notification-pull-request-review'
import { PullRequestCommentLike } from './pull-request-comment-like'
import { Account } from '../../models/account'

interface IPullRequestReviewProps {
  readonly dispatcher: Dispatcher
  readonly repository: RepositoryWithGitHubRepository
  readonly pullRequest: PullRequest
  readonly review: ValidNotificationPullRequestReview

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

interface IPullRequestReviewState {
  readonly switchingToPullRequest: boolean
}

/**
 * Dialog to show a pull request review.
 */
export class PullRequestReview extends React.Component<
  IPullRequestReviewProps,
  IPullRequestReviewState
> {
  public constructor(props: IPullRequestReviewProps) {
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
      review,
      onSubmit,
      onDismissed,
    } = this.props

    const icon = getPullRequestReviewStateIcon(review.state)

    return (
      <PullRequestCommentLike
        id="pull-request-review"
        dispatcher={dispatcher}
        repository={repository}
        pullRequest={pullRequest}
        eventDate={new Date(review.submitted_at)}
        eventVerb={getVerbForPullRequestReview(review)}
        eventIconSymbol={icon.symbol}
        eventIconClass={icon.className}
        externalURL={review.html_url}
        user={review.user}
        body={review.body}
        switchingToPullRequest={this.state.switchingToPullRequest}
        switchButtonTitle={this.getSwitchButtonTitle()}
        onConfirm={this.onSubmit}
        onSubmit={onSubmit}
        onDismissed={onDismissed}
        underlineLinks={this.props.underlineLinks}
        accounts={this.props.accounts}
      />
    )
  }

  private getSwitchButtonTitle() {
    if (this.props.review.state === 'APPROVED') {
      return undefined
    }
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
      review,
    } = this.props

    const isApprovedReview = review.state === 'APPROVED'

    // Only switch to the PR when needed, if it's not an approved review
    if (!isApprovedReview && (shouldChangeRepository || shouldCheckoutBranch)) {
      this.setState({ switchingToPullRequest: true })
      await dispatcher.selectRepository(repository)
      await dispatcher.checkoutPullRequest(repository, pullRequest)
      this.setState({ switchingToPullRequest: false })

      dispatcher.recordPullRequestReviewDialogSwitchToPullRequest(review.state)
    }

    this.props.onDismissed()
  }
}

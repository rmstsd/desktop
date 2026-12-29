import { Link } from '../lib/antd-ui/link'
import { openExternalLink } from '../lib/open-external-link'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button } from '../lib/antd-ui/button'
import { interceptFormClick } from '../dialog/form-actions'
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
        renderFooterContent={this.renderFooterContent}
        onSubmit={onSubmit}
        onDismissed={onDismissed}
        underlineLinks={this.props.underlineLinks}
        accounts={this.props.accounts}
      />
    )
  }

  private renderFooterContent = () => {
    const { review, shouldChangeRepository, shouldCheckoutBranch } = this.props
    const isApprovedReview = review.state === 'APPROVED'

    let okButtonTitle: undefined | string = undefined

    if (!isApprovedReview) {
      if (shouldChangeRepository) {
        okButtonTitle = __DARWIN__
          ? 'Switch to Repository and Pull Request'
          : 'Switch to repository and pull request'
      } else if (shouldCheckoutBranch) {
        okButtonTitle = __DARWIN__
          ? 'Switch to Pull Request'
          : 'Switch to pull request'
      }
    }

    const okCancelButtonGroup = (
      <ButtonGroup className="button-group">
        {okButtonTitle !== undefined && (
          <Button
            variant="secondary"
            className="button-component"
            type="reset"
            render={interceptFormClick(this.props.onDismissed)}
          >
            Dismiss
          </Button>
        )}
        <Button
          variant="primary"
          className="button-component"
          type="submit"
          isDisabled={this.state.switchingToPullRequest}
          render={interceptFormClick(this.onSubmit)}
        >
          {okButtonTitle}
        </Button>
      </ButtonGroup>
    )

    const openInBrowserText = __DARWIN__ ? 'Open in Browser' : 'Open in browser'

    return (
      <div className="row-component pull-request-review-actions">
        <div className="footer-links">
          <Link
            href={review.html_url}
            className="link-button-component"
            onClick={openExternalLink}
          >
            {openInBrowserText}
          </Link>
        </div>
        {okCancelButtonGroup}
      </div>
    )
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

import { Button, Flex, Form, Spin, Typography } from 'antd'
import { ModalHost } from '../window/modal-host'
import { desktopToken as token } from '../lib/antd-theme'
import { x as closeIcon } from '../octicons/octicons.generated'

import { openExternalLink } from '../lib/open-external-link'
import * as React from 'react'

import { PullRequest } from '../../models/pull-request'
import { Dispatcher } from '../dispatcher'
import { Octicon, OcticonSymbol } from '../octicons'
import * as octicons from '../octicons/octicons.generated'
import { RepositoryWithGitHubRepository } from '../../models/repository'
import { SandboxedMarkdown } from '../lib/sandboxed-markdown'

import classNames from 'classnames'
import { Avatar } from '../lib/avatar'
import { formatDate } from '../../lib/format-date'
import { getStealthEmailForUser } from '../../lib/email'
import { IAPIIdentity } from '../../lib/api'
import { Account } from '../../models/account'

interface IPullRequestCommentLikeProps {
  readonly id?: string
  readonly dispatcher: Dispatcher
  readonly repository: RepositoryWithGitHubRepository
  readonly pullRequest: PullRequest
  readonly eventDate: Date
  readonly eventVerb: string
  readonly eventIconSymbol: OcticonSymbol
  readonly eventIconClass: string
  readonly externalURL: string
  readonly user: IAPIIdentity
  readonly body: string

  readonly switchingToPullRequest: boolean

  readonly underlineLinks: boolean

  readonly switchButtonTitle?: string
  readonly onConfirm: (event: React.MouseEvent<HTMLButtonElement>) => void

  readonly onSubmit: () => void
  readonly onDismissed: () => void

  readonly accounts: ReadonlyArray<Account>
}

/**
 * Dialog to show a pull request review.
 */
export class PullRequestCommentLike extends React.Component<IPullRequestCommentLikeProps> {
  public render() {
    const { title, pullRequestNumber } = this.props.pullRequest

    const header = (
      <div className="pull-request-comment-like-dialog-header">
        {this.renderPullRequestIcon()}
        <span className="pr-title">
          {title} <span className="pr-number">#{pullRequestNumber}</span>{' '}
        </span>
      </div>
    )

    return (
      <ModalHost
        id={this.props.id}
        onDismissed={this.props.onDismissed}
        onSubmit={this.props.onSubmit}
        backdropDismissable={false}
        className=""
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Flex
              className="dialog-header"
              align="center"
              gap={token.marginXS}
              style={{ padding: `${token.paddingSM}px ${token.paddingLG}px` }}
            >
              <Typography.Title
                level={5}
                id={headingId}
                style={{ margin: 0, flex: 1, minWidth: 0 }}
              >
                {header}
              </Typography.Title>
              {this.props.switchingToPullRequest && <Spin size="small" />}
              <Button
                type="text"
                size="small"
                className="close"
                title="关闭"
                onClick={dismiss}
                icon={<Octicon symbol={closeIcon} />}
              />
            </Flex>
            <Form layout="vertical" onFinish={() => submit()} onReset={dismiss}>
              <Flex
                className="dialog-content"
                vertical
                style={{ padding: token.paddingLG, paddingTop: token.paddingXS }}
              >
                <div className="comment-container">
                  {this.renderTimelineItem()}
                  {this.renderCommentBubble()}
                </div>
              </Flex>
              <Flex
                className="dialog-footer"
                align="center"
                justify="end"
                gap={token.marginXS}
                wrap={true}
                style={{
                  padding: `${token.paddingSM}px ${token.paddingLG}px`,
                  background: token.colorBgLayout,
                  borderTop: `${token.lineWidth}px solid ${token.colorBorderSecondary}`,
                }}
              >
                <Button
                  type="link"
                  href={this.props.externalURL}
                  onClick={openExternalLink}
                  style={{ marginInlineEnd: 'auto' }}
                >
                  在浏览器中打开
                </Button>
                {this.props.switchButtonTitle !== undefined && (
                  <Button htmlType="reset">关闭</Button>
                )}
                <Button
                  type="primary"
                  htmlType="submit"
                  disabled={this.props.switchingToPullRequest}
                  onClick={this.props.onConfirm}
                >
                  {this.props.switchButtonTitle ?? '关闭'}
                </Button>
              </Flex>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private renderTimelineItem() {
    const { user, repository, eventDate, eventVerb, externalURL, accounts } =
      this.props
    const { endpoint } = repository.gitHubRepository
    const userAvatar = {
      name: user.login,
      email: getStealthEmailForUser(user.id, user.login, endpoint),
      avatarURL: user.avatar_url,
      endpoint: endpoint,
    }

    const bottomLine = this.shouldRenderCommentBubble()
      ? null
      : this.renderDashedTimelineLine('bottom')

    const timelineItemClass = classNames('timeline-item', {
      'with-comment': this.shouldRenderCommentBubble(),
    })

    return (
      <div className="timeline-item-container">
        {this.renderDashedTimelineLine('top')}
        <div className={timelineItemClass}>
          <Avatar
            accounts={accounts}
            user={userAvatar}
            title={null}
            size={40}
          />
          {this.renderReviewIcon()}
          <div className="summary">
            <Typography.Link
              href={user.html_url}
              onClick={openExternalLink}
            >
              {user.login}
            </Typography.Link>{' '}
            {eventVerb}你的拉取请求 ·{' '}
            <Typography.Link
              href={externalURL}
              onClick={openExternalLink}
              style={{ whiteSpace: 'nowrap' }}
            >
              {formatDate(eventDate)}
            </Typography.Link>
          </div>
        </div>
        {bottomLine}
      </div>
    )
  }

  private shouldRenderCommentBubble() {
    return this.props.body !== ''
  }

  private renderCommentBubble() {
    if (!this.shouldRenderCommentBubble()) {
      return null
    }

    return (
      <div className="comment-bubble-container">
        <div className="comment-bubble">{this.renderReviewBody()}</div>
        {this.renderDashedTimelineLine('bottom')}
      </div>
    )
  }

  private renderDashedTimelineLine(type: 'top' | 'bottom') {
    return (
      <svg
        aria-hidden="true"
        xmlns="http://www.w3.org/2000/svg"
        className={`timeline-line ${type}`}
      >
        {/* Need to use 0.5 for X to prevent nearest neighbour filtering causing
        the line to appear semi-transparent. */}
        <line x1="0.5" y1="0" x2="0.5" y2="100%" />
      </svg>
    )
  }

  private onMarkdownLinkClicked = (url: string) => {
    this.props.dispatcher.openInBrowser(url)
  }

  private renderReviewBody() {
    const { body, pullRequest } = this.props
    const { base } = pullRequest

    return (
      <SandboxedMarkdown
        markdown={body}
        baseHref={base.gitHubRepository.htmlURL ?? undefined}
        repository={base.gitHubRepository}
        onMarkdownLinkClicked={this.onMarkdownLinkClicked}
        markdownContext="PullRequestComment"
        underlineLinks={this.props.underlineLinks}
        title="拉取请求的 Markdown 评论"
      />
    )
  }

  private renderPullRequestIcon = () => {
    const { pullRequest } = this.props

    const cls = classNames('pull-request-icon', {
      draft: pullRequest.draft,
    })

    return (
      <Octicon
        className={cls}
        symbol={
          pullRequest.draft
            ? octicons.gitPullRequestDraft
            : octicons.gitPullRequest
        }
      />
    )
  }

  private renderReviewIcon = () => {
    const { eventIconSymbol, eventIconClass } = this.props

    return (
      <div className={classNames('review-icon-container', eventIconClass)}>
        <Octicon symbol={eventIconSymbol} />
      </div>
    )
  }
}

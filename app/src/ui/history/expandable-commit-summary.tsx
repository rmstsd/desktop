import { Button, Tooltip } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import {
  copy as copyIcon,
  check as copiedIcon,
} from '../octicons/octicons.generated'
import { copyText } from '../lib/copy-text'
import { controlAttributes } from '../lib/aria-types'
import * as React from 'react'
import classNames from 'classnames'

import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'
import { RichText } from '../lib/rich-text'
import { Repository } from '../../models/repository'
import { Commit, getCommitMessage } from '../../models/commit'
import { getAvatarUsersForCommit, IAvatarUser } from '../../models/avatar'
import { Tokenizer } from '../../lib/text-token-parser'
import { wrapRichTextCommitMessage } from '../../lib/wrap-rich-text-commit-message'
import { IChangesetData } from '../../lib/git'
import uniqWith from 'lodash/uniqWith'

import { UnreachableCommitsTab } from './unreachable-commits-dialog'
import memoizeOne from 'memoize-one'
import { Avatar } from '../lib/avatar'

import { Account } from '../../models/account'

interface IExpandableCommitSummaryProps {
  readonly repository: Repository
  readonly selectedCommits: ReadonlyArray<Commit>
  readonly shasInDiff: ReadonlyArray<string>
  readonly changesetData: IChangesetData

  /** Called to highlight certain shas in the history */
  readonly onHighlightShas: (shasToHighlight: ReadonlyArray<string>) => void

  /** Called to show unreachable commits dialog */
  readonly showUnreachableCommits: (tab: UnreachableCommitsTab) => void

  readonly accounts: ReadonlyArray<Account>
}

export class ExpandableCommitSummary extends React.Component<IExpandableCommitSummaryProps> {
  private getMessage = memoizeOne((commit: Commit, repository: Repository) =>
    wrapRichTextCommitMessage(
      commit.summary || '空提交信息',
      commit.body,
      new Tokenizer(repository)
    )
  )

  private getCountCommitsNotInDiff = memoizeOne(
    (
      selectedCommits: ReadonlyArray<Commit>,
      shasInDiff: ReadonlyArray<string>
    ) => {
      if (selectedCommits.length === 1) {
        return 0
      } else {
        const shas = new Set(shasInDiff)
        return selectedCommits.reduce(
          (acc, c) => acc + (shas.has(c.sha) ? 0 : 1),
          0
        )
      }
    }
  )

  private renderDescription() {
    const { selectedCommits, repository } = this.props
    if (selectedCommits.length !== 1) {
      return null
    }

    const { body } = this.getMessage(selectedCommits[0], repository)
    return body.length === 0 ? null : (
      <RichText
        className="ecs-description-text selectable"
        repository={repository}
        text={body}
      />
    )
  }

  private onHighlightShasInDiff = () => {
    this.props.onHighlightShas(this.props.shasInDiff)
  }

  private onHighlightShasNotInDiff = () => {
    const { onHighlightShas, selectedCommits, shasInDiff } = this.props
    onHighlightShas(
      selectedCommits.filter(c => !shasInDiff.includes(c.sha)).map(c => c.sha)
    )
  }

  private onRemoveHighlightOfShas = () => {
    this.props.onHighlightShas([])
  }

  private showUnreachableCommits = () => {
    this.props.showUnreachableCommits(UnreachableCommitsTab.Unreachable)
  }

  private showReachableCommits = () => {
    this.props.showUnreachableCommits(UnreachableCommitsTab.Reachable)
  }

  private renderCommitsNotReachable = () => {
    const { selectedCommits, shasInDiff } = this.props
    if (selectedCommits.length === 1) {
      return
    }

    const excludedCommitsCount = this.getCountCommitsNotInDiff(
      selectedCommits,
      shasInDiff
    )

    if (excludedCommitsCount === 0) {
      return
    }

    return (
      <div className="commit-unreachable-info">
        <Octicon symbol={octicons.info} />
        未包含{' '}
        <Button
          onMouseOver={this.onHighlightShasNotInDiff}
          onMouseOut={this.onRemoveHighlightOfShas}
          onFocus={this.onHighlightShasNotInDiff}
          onBlur={this.onRemoveHighlightOfShas}
          type="text"
          className="link-button-component"
          onClick={this.showUnreachableCommits}
        >
          {excludedCommitsCount} 个不可达的提交
        </Button>
      </div>
    )
  }

  private renderAuthor(user: IAvatarUser): string | React.JSX.Element {
    if (!user) {
      return '未知用户'
    }

    if (user.name) {
      return (
        <>
          {user.name}
          {' <'}
          {user.email}
          {'>'}
        </>
      )
    }

    return user.email
  }

  private renderAuthors = () => {
    const { repository, selectedCommits, accounts } = this.props
    const authors = uniqWith(
      getAvatarUsersForCommit(repository.gitHubRepository, selectedCommits[0]),
      (a, b) => a.email === b.email && a.name === b.name
    )

    return (
      <div
        className="ecs-meta-item authors"
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          columnGap: token.marginXS,
        }}
      >
        {authors.map((user, i) => (
          <div className="author selectable" key={i}>
            <Avatar accounts={accounts} user={user} title={null} />
            <div className="commit-summary-author-identity">
              {this.renderAuthor(user)}
            </div>
          </div>
        ))}
      </div>
    )
  }

  private renderCommitRef = () => {
    const { sha } = this.props.selectedCommits[0]

    return (
      <div className="ecs-meta-item commit-ref">
        <Octicon symbol={octicons.gitCommit} />
        <div
          className="ref selectable"
          style={{ fontFamily: token.fontFamilyCode }}
        >
          {sha.slice(0, 7)}
        </div>
        <Tooltip key={sha} title="复制完整 SHA">
          <Button
            type="text"
            size="small"
            className="button-component copy-button"
            style={{
              minHeight: 0,
              height: token.fontSizeLG,
              marginLeft: 0,
              padding: 0,
            }}
            onClick={event => copyText(event.currentTarget, sha)}
            {...controlAttributes({ label: '复制完整 SHA' })}
          >
            <Octicon
              symbol={copyIcon}
              className="copy-icon"
              height={token.fontSizeLG}
            />
            <Octicon
              symbol={copiedIcon}
              className="copied-icon"
              height={token.fontSizeLG}
            />
            <span role="status" className="sr-only" />
          </Button>
        </Tooltip>
      </div>
    )
  }

  private renderSummaryText = () => {
    const { selectedCommits, shasInDiff } = this.props
    if (selectedCommits.length === 1) {
      const { summary } = this.getMessage(
        selectedCommits[0],
        this.props.repository
      )
      return (
        <RichText
          repository={this.props.repository}
          className="selectable"
          text={summary}
        />
      )
    }

    const commitsNotInDiff = this.getCountCommitsNotInDiff(
      selectedCommits,
      shasInDiff
    )
    const numInDiff = selectedCommits.length - commitsNotInDiff
    const commitCount = `${numInDiff} 个提交`

    return (
      <>
        显示{' '}
        {commitsNotInDiff > 0 ? (
          <Button
            onMouseOver={this.onHighlightShasInDiff}
            onMouseOut={this.onRemoveHighlightOfShas}
            onFocus={this.onHighlightShasInDiff}
            onBlur={this.onRemoveHighlightOfShas}
            type="text"
            className="link-button-component commits-in-diff"
            onClick={this.showReachableCommits}
          >
            {commitCount}
          </Button>
        ) : (
          commitCount
        )}
        的更改
      </>
    )
  }

  private renderSummary = () => {
    const { selectedCommits } = this.props
    const message =
      selectedCommits.length === 1 ? getCommitMessage(selectedCommits[0]) : ''
    const summaryClassNames = classNames('ecs-title', {
      'empty-summary':
        selectedCommits.length === 1 && !selectedCommits[0].summary,
    })

    return (
      <div
        className={summaryClassNames}
        style={{
          padding: 0,
          gap: token.marginXS,
          fontSize: token.fontSize,
          fontWeight: token.fontWeightStrong,
          alignItems: 'center',
        }}
      >
        {this.renderSummaryText()}
        {message && (
          <Tooltip key={selectedCommits[0].sha} title="复制提交信息">
            <Button
              type="text"
              size="small"
              className="button-component copy-button"
              style={{
                minHeight: 0,
                height: token.fontSizeLG,
                marginLeft: 0,
                padding: 0,
                alignSelf: 'center',
              }}
              onClick={event => copyText(event.currentTarget, message)}
              {...controlAttributes({ label: '复制提交信息' })}
            >
              <Octicon
                symbol={copyIcon}
                className="copy-icon"
                height={token.fontSizeLG}
              />
              <Octicon
                symbol={copiedIcon}
                className="copied-icon"
                height={token.fontSizeLG}
              />
              <span role="status" className="sr-only" />
            </Button>
          </Tooltip>
        )}
      </div>
    )
  }

  private renderMetaItems = () => {
    if (this.props.selectedCommits.length > 1) {
      return null
    }

    return (
      <div
        className="ecs-meta"
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          columnGap: token.marginXS,
          rowGap: token.marginXXS,
          color: token.colorTextSecondary,
        }}
      >
        {this.renderAuthors()}
        <div
          className="commit-stats"
          style={{ gap: token.marginXS, flexWrap: 'wrap' }}
        >
          {this.renderCommitRef()}
          {this.renderLinesChanged()}
        </div>
        {this.renderTags()}
      </div>
    )
  }

  public render() {
    return (
      <div
        id="expandable-commit-summary"
        className="expandable-commit-summary"
        style={{
          padding: `${token.paddingXS}px ${token.paddingSM}px`,
          display: 'flex',
          flexDirection: 'column',
          gap: token.marginXXS,
          background: token.colorBgLayout,
          borderBottom: `1px solid ${token.colorBorderSecondary}`,
        }}
        key={this.props.selectedCommits[0].sha}
      >
        {this.renderSummary()}
        <div className="beneath-summary" style={{ padding: 0 }}>
          {this.renderDescription()}
          {this.renderMetaItems()}
        </div>
        {this.renderCommitsNotReachable()}
      </div>
    )
  }

  private renderLinesChanged() {
    const { linesAdded, linesDeleted } = this.props.changesetData
    if (linesAdded === 0 && linesDeleted === 0) {
      return null
    }

    return (
      <div className="ecs-meta-item lines-added-deleted">
        <Octicon symbol={octicons.diff} />
        <div
          className="commit-lines-added"
          style={{ color: token.colorSuccess }}
        >
          新增 {linesAdded} 行
        </div>
        <div
          className="commit-lines-deleted"
          style={{ color: token.colorError }}
        >
          删除 {linesDeleted} 行
        </div>
      </div>
    )
  }

  private renderTags() {
    const { tags } = this.props.selectedCommits[0]

    if (tags.length === 0) {
      return
    }

    return (
      <div className="ecs-meta-item tags selectable">
        <Octicon symbol={octicons.tag} />
        <span>{tags.join(', ')}</span>
      </div>
    )
  }
}

import { Button, Flex, Tag, Tooltip, Typography } from 'antd'
import { desktopToken as token } from '../../lib/antd-theme'
import { List } from '../../lib/list'
import {
  copy as copyIcon,
  check as copiedIcon,
} from '../../octicons/octicons.generated'
import { copyText } from '../../lib/copy-text'
import { openExternalLink } from '../../lib/open-external-link'
import * as React from 'react'

import { assertNever } from '../../../lib/fatal-error'
import {
  ICopilotResolutionSummary,
  IConflictContextReference,
} from '../../../lib/copilot-conflict-resolution'
import { GitHubRepository } from '../../../models/github-repository'
import { MultiCommitOperationKind } from '../../../models/multi-commit-operation'

import { SandboxedMarkdown } from '../../lib/sandboxed-markdown'

import { Octicon } from '../../octicons'
import * as octicons from '../../octicons/octicons.generated'

interface ICopilotConflictsResolutionSummaryProps {
  readonly summary: ICopilotResolutionSummary
  readonly operationKind: MultiCommitOperationKind
  readonly gitHubRepository: GitHubRepository | null
  readonly onMarkdownLinkClicked: (url: string) => void
}

/**
 * Builds the operation subheading — e.g. "Merging Feature-A into
 * Feature-B" — with branch names displayed as tags.
 */
function getOperationPhrase(
  kind: MultiCommitOperationKind,
  ourLabel: string,
  theirLabel: string
): React.JSX.Element {
  const ours = (
    <Tag>{ourLabel === 'current branch' ? '当前分支' : ourLabel}</Tag>
  )
  const theirs = (
    <Tag>{theirLabel === 'incoming branch' ? '传入分支' : theirLabel}</Tag>
  )
  switch (kind) {
    case MultiCommitOperationKind.Merge:
      return (
        <span>
          将 {theirs} 合并到 {ours}
        </span>
      )
    case MultiCommitOperationKind.Rebase:
      // 变基时 ours 是基准分支，theirs 是正在变基的分支。
      return (
        <span>
          将 {theirs} 变基到 {ours}
        </span>
      )
    case MultiCommitOperationKind.CherryPick:
      if (theirLabel === 'cherry-picked commit') {
        return <span>将所选提交拣选到 {ours}</span>
      }
      return (
        <span>
          从 {theirs} 拣选提交到 {ours}
        </span>
      )
    case MultiCommitOperationKind.Squash:
      return <span>压缩 {theirs} 上的提交</span>
    case MultiCommitOperationKind.Reorder:
      return <span>调整 {theirs} 的提交顺序</span>
    default:
      return assertNever(kind, `Unknown operation kind: ${kind}`)
  }
}

/**
 * Custom CSS injected into the SandboxedMarkdown iframe to make headings
 * match the surrounding summary card rather than using full-size GFM styles.
 */
const summaryMarkdownCSS = `
  .markdown-body h1,
  .markdown-body h2,
  .markdown-body h3,
  .markdown-body h4,
  .markdown-body h5,
  .markdown-body h6 {
    font-size: 1em;
    margin-top: 0.75em;
    margin-bottom: 0.25em;
    padding-bottom: 0;
    border-bottom: none;
  }

  .markdown-body h1:first-child,
  .markdown-body h2:first-child,
  .markdown-body h3:first-child,
  .markdown-body h4:first-child,
  .markdown-body h5:first-child,
  .markdown-body h6:first-child {
    margin-top: 0;
  }

  .markdown-body p:last-child {
    margin-bottom: 0;
  }
`

/**
 * The Copilot resolution summary card rendered at the top of the conflict
 * resolution dialog. Combines a deterministic title, the model-authored
 * markdown body, and a Desktop-rendered references block with real links
 * to PRs and commits.
 */
export class CopilotConflictsResolutionSummary extends React.Component<ICopilotConflictsResolutionSummaryProps> {
  public render() {
    const { summary, operationKind } = this.props
    const phrase = getOperationPhrase(
      operationKind,
      summary.ourLabel,
      summary.theirLabel
    )

    return (
      <div className="copilot-conflicts-summary">
        <h2 className="copilot-conflicts-summary-theme">
          <Octicon
            symbol={octicons.copilot}
            className="copilot-conflicts-summary-copilot-icon"
          />
          <span className="copilot-conflicts-summary-theme-label">
            冲突解决摘要
          </span>
        </h2>
        <div className="copilot-conflicts-summary-body">
          <p className="copilot-conflicts-summary-operation">{phrase}</p>
          {this.renderMarkdownBody()}
          {this.renderReferences()}
        </div>
      </div>
    )
  }

  private renderMarkdownBody(): React.JSX.Element | null {
    const { markdown } = this.props.summary
    if (markdown === null || markdown.trim() === '') {
      return null
    }

    return (
      <div className="copilot-conflicts-summary-markdown">
        <SandboxedMarkdown
          markdown={markdown}
          repository={this.props.gitHubRepository ?? undefined}
          onMarkdownLinkClicked={this.props.onMarkdownLinkClicked}
          underlineLinks
          title="Copilot 冲突解决摘要"
          customCSS={summaryMarkdownCSS}
        />
      </div>
    )
  }

  private renderReferences(): React.JSX.Element | null {
    const { references } = this.props.summary
    if (references.length === 0) {
      return null
    }

    return (
      <div className="copilot-conflicts-summary-references">
        <h3 className="copilot-conflicts-summary-references-title">相关资料</h3>
        <References
          references={references}
          repository={this.props.gitHubRepository}
        />
      </div>
    )
  }
}

function References({
  references,
  repository,
}: {
  readonly references: ReadonlyArray<IConflictContextReference>
  readonly repository: GitHubRepository | null
}) {
  const [focused, setFocused] = React.useState<number>()
  return (
    <div
      className="copilot-conflicts-summary-reference-list"
      style={{
        height: Math.min(6, references.length) * token.controlHeight,
        maxHeight: '30vh',
      }}
    >
      <List
        role="list"
        rowCount={references.length}
        rowHeight={token.controlHeight}
        selectedRows={
          focused !== undefined && focused < references.length ? [focused] : []
        }
        onSelectedRowChanged={setFocused}
        onRowFocus={setFocused}
        onRowClick={(_, source) => {
          if (
            source.kind === 'keyboard' &&
            source.event.target === source.event.currentTarget &&
            source.event.target instanceof HTMLElement
          ) {
            source.event.target.querySelector<HTMLElement>('a, button')?.click()
          }
        }}
        rowRenderer={index => {
          const ref = references[index]
          return (
            <Flex
              key={
                ref.kind === 'commit' ? ref.commit.sha : ref.pullRequest.number
              }
              className="copilot-conflicts-summary-reference-item"
              align="center"
              gap={token.marginXXS}
              style={{
                width: '100%',
                minWidth: 0,
                paddingRight: token.paddingSM,
              }}
              onKeyDown={event => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.stopPropagation()
                }
              }}
            >
              {renderReference(ref, repository)}
            </Flex>
          )
        }}
      />
    </div>
  )
}

function buildPullRequestUrl(
  gitHubRepository: GitHubRepository | null,
  prNumber: number
): string | null {
  const base = gitHubRepository?.htmlURL ?? null
  return base !== null ? `${base}/pull/${prNumber}` : null
}

function buildCommitUrl(
  gitHubRepository: GitHubRepository | null,
  sha: string
): string | null {
  const base = gitHubRepository?.htmlURL ?? null
  return base !== null ? `${base}/commit/${sha}` : null
}

/**
 * Render a reference title as a link when we have a URL, or as plain
 * text otherwise.
 */
function renderTitle(text: string, url: string | null): React.JSX.Element {
  if (url === null) {
    return (
      <Typography.Text
        ellipsis={{ tooltip: text }}
        className="copilot-conflicts-summary-reference-title"
      >
        {text}
      </Typography.Text>
    )
  }
  return (
    <Typography.Link
      href={url}
      title={text}
      ellipsis={true}
      className="link-button-component copilot-conflicts-summary-reference-title"
      onClick={openExternalLink}
    >
      {text}
    </Typography.Link>
  )
}

function renderReference(
  ref: IConflictContextReference,
  gitHubRepository: GitHubRepository | null
): React.JSX.Element {
  switch (ref.kind) {
    case 'pullRequest':
      return (
        <>
          <Octicon
            symbol={octicons.gitPullRequest}
            className="copilot-conflicts-summary-reference-icon"
          />
          {renderTitle(
            ref.pullRequest.title,
            buildPullRequestUrl(gitHubRepository, ref.pullRequest.number)
          )}
          <span className="copilot-conflicts-summary-reference-id">
            #{ref.pullRequest.number}
          </span>
        </>
      )

    case 'commit':
      return (
        <>
          <Octicon
            symbol={octicons.gitCommit}
            className="copilot-conflicts-summary-reference-icon"
          />
          {renderTitle(
            ref.commit.summary,
            ref.commit.isOnRemote
              ? buildCommitUrl(gitHubRepository, ref.commit.sha)
              : null
          )}
          <span className="copilot-conflicts-summary-reference-commit-ref">
            <span className="ref selectable">{ref.commit.shortSha}</span>
            <Tooltip title="复制完整 SHA" mouseEnterDelay={0.4}>
              <Button
                type="text"
                size="small"
                className="button-component copy-button"
                onClick={event => copyText(event.currentTarget, ref.commit.sha)}
                title="复制完整 SHA"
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
          </span>
          {!ref.commit.isOnRemote && (
            <span className="copilot-conflicts-summary-reference-tag">
              仅本地
            </span>
          )}
        </>
      )
    default:
      return assertNever(ref, `Unknown reference kind: ${ref}`)
  }
}

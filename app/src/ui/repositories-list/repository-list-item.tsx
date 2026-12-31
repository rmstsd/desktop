import { Flex, Tooltip, Typography } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import * as React from 'react'

import { Repository } from '../../models/repository'
import { Octicon, iconForRepository } from '../octicons'
import * as octicons from '../octicons/octicons.generated'
import { Repositoryish } from './group-repositories'
import { HighlightText } from '../lib/highlight-text'
import { formatPath } from '../../lib/path'
import { IMatches } from '../../lib/fuzzy-find'
import { IAheadBehind } from '../../models/branch'
import classNames from 'classnames'

import { enableAccessibleListToolTips } from '../../lib/feature-flag'

interface IRepositoryListItemProps {
  readonly repository: Repositoryish
  readonly selected: boolean

  /** Does the repository need to be disambiguated in the list? */
  readonly needsDisambiguation: boolean

  /** The characters in the repository name to highlight */
  readonly matches: IMatches

  /** Number of commits this local repo branch is behind or ahead of its remote branch */
  readonly aheadBehind: IAheadBehind | null

  /** Number of uncommitted changes */
  readonly changedFilesCount: number
}

/** A repository item. */
export class RepositoryListItem extends React.Component<
  IRepositoryListItemProps,
  {}
> {
  public render() {
    const repository = this.props.repository
    const gitHubRepo =
      repository instanceof Repository ? repository.gitHubRepository : null
    const hasChanges = this.props.changedFilesCount > 0

    const alias: string | null =
      repository instanceof Repository ? repository.alias : null

    let prefix: string | null = null
    if (this.props.needsDisambiguation && gitHubRepo) {
      prefix = `${gitHubRepo.owner.login}/`
    }

    const classNameList = classNames('name', {
      alias: alias !== null,
    })

    return (
      <Flex
        className="repository-list-item"
        align="center"
        gap={token.marginXXS}
        style={{
          minWidth: 0,
          height: '100%',
          background: this.props.selected ? token.colorPrimaryBg : undefined,
          color: this.props.selected ? token.colorPrimary : undefined,
        }}
      >
        <Octicon
          className="icon-for-repository"
          symbol={iconForRepository(repository)}
        />

        <Typography.Text
          className={classNameList}
          ellipsis={{
            tooltip: enableAccessibleListToolTips()
              ? false
              : {
                  title: this.renderTooltip(),
                  placement: 'right',
                  mouseEnterDelay: 0.4,
                },
          }}
          style={{ minWidth: 0, color: 'inherit' }}
        >
          {prefix ? <span className="prefix">{prefix}</span> : null}
          <HighlightText
            text={alias ?? repository.name}
            highlight={this.props.matches.title}
          />
        </Typography.Text>

        {repository instanceof Repository &&
          renderRepoIndicators({
            aheadBehind: this.props.aheadBehind,
            hasChanges: hasChanges,
          })}
      </Flex>
    )
  }

  private renderTooltip() {
    const repo = this.props.repository
    const gitHubRepo = repo instanceof Repository ? repo.gitHubRepository : null
    const alias = repo instanceof Repository ? repo.alias : null
    const realName = gitHubRepo ? gitHubRepo.fullName : repo.name

    return (
      <>
        <div className="repository-tooltip-name">
          <strong>{realName}</strong>
          {alias && <>（{alias}）</>}
        </div>
        <div className="repository-tooltip-path">{formatPath(repo.path)}</div>
      </>
    )
  }

  public shouldComponentUpdate(nextProps: IRepositoryListItemProps): boolean {
    if (
      nextProps.repository instanceof Repository &&
      this.props.repository instanceof Repository
    ) {
      return (
        nextProps.repository !== this.props.repository ||
        nextProps.selected !== this.props.selected ||
        nextProps.changedFilesCount !== this.props.changedFilesCount ||
        nextProps.aheadBehind !== this.props.aheadBehind ||
        nextProps.matches !== this.props.matches
      )
    } else {
      return true
    }
  }
}

function renderRepoIndicators(props: {
  aheadBehind: IAheadBehind | null
  hasChanges: boolean
}) {
  return (
    <div className="repo-indicators">
      {props.aheadBehind && renderAheadBehindIndicator(props.aheadBehind)}
      {props.hasChanges && renderChangesIndicator()}
    </div>
  )
}

/** Describe the branch's divergence from its upstream for both list tooltips. */
export function getAheadBehindTooltip(aheadBehind: IAheadBehind | null) {
  if (aheadBehind === null) {
    return null
  }

  const { ahead, behind } = aheadBehind
  if (ahead === 0 && behind === 0) {
    return null
  }

  const difference = [
    behind ? `落后 ${behind} 个提交` : '',
    ahead ? `领先 ${ahead} 个提交` : '',
  ]
    .filter(Boolean)
    .join('，')
  return `与上游分支相比，当前分支${difference}。`
}

const renderAheadBehindIndicator = (aheadBehind: IAheadBehind) => {
  const aheadBehindTooltip = getAheadBehindTooltip(aheadBehind)
  if (aheadBehindTooltip === null) {
    return null
  }

  const { ahead, behind } = aheadBehind
  return (
    <Tooltip
      mouseEnterDelay={0.4}
      title={enableAccessibleListToolTips() ? null : aheadBehindTooltip}
    >
      <span className="ahead-behind">
        {ahead > 0 && <Octicon symbol={octicons.arrowUp} />}
        {behind > 0 && <Octicon symbol={octicons.arrowDown} />}
      </span>
    </Tooltip>
  )
}

const renderChangesIndicator = () => (
  <Tooltip
    mouseEnterDelay={0.4}
    title={enableAccessibleListToolTips() ? null : '此仓库有未提交的更改。'}
  >
    <span
      className="change-indicator-wrapper"
      style={{ color: token.colorPrimary }}
    >
      <Octicon symbol={octicons.dotFill} />
    </span>
  </Tooltip>
)

import { Tooltip as HeroTooltip } from '../lib/antd-ui/tooltip'
import * as React from 'react'

import { Repository } from '../../models/repository'
import { Octicon, iconForRepository } from '../octicons'
import * as octicons from '../octicons/octicons.generated'
import { Repositoryish } from './group-repositories'
import { HighlightText } from '../lib/highlight-text'
import { IMatches } from '../../lib/fuzzy-find'
import { IAheadBehind } from '../../models/branch'
import classNames from 'classnames'

import { enableAccessibleListToolTips } from '../../lib/feature-flag'

interface IRepositoryListItemProps {
  readonly repository: Repositoryish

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
      <HeroTooltip delay={400} isDisabled={enableAccessibleListToolTips()}>
        <HeroTooltip.Trigger
          role="presentation"
          tabIndex={-1}
          className="repository-list-item"
        >
          <Octicon
            className="icon-for-repository"
            symbol={iconForRepository(repository)}
          />

          <div className={classNames(classNameList)}>
            {prefix ? <span className="prefix">{prefix}</span> : null}
            <HighlightText
              text={alias ?? repository.name}
              highlight={this.props.matches.title}
            />
          </div>

          {repository instanceof Repository &&
            renderRepoIndicators({
              aheadBehind: this.props.aheadBehind,
              hasChanges: hasChanges,
            })}
        </HeroTooltip.Trigger>
        <HeroTooltip.Content>
          <div className="tooltip-content">{this.renderTooltip()}</div>
        </HeroTooltip.Content>
      </HeroTooltip>
    )
  }

  private renderTooltip() {
    const repo = this.props.repository
    const gitHubRepo = repo instanceof Repository ? repo.gitHubRepository : null
    const alias = repo instanceof Repository ? repo.alias : null
    const realName = gitHubRepo ? gitHubRepo.fullName : repo.name

    return (
      <>
        <div>
          <strong>{realName}</strong>
          {alias && <>（{alias}）</>}
        </div>
        <div>{repo.path}</div>
      </>
    )
  }

  public shouldComponentUpdate(nextProps: IRepositoryListItemProps): boolean {
    if (
      nextProps.repository instanceof Repository &&
      this.props.repository instanceof Repository
    ) {
      return (
        nextProps.repository.id !== this.props.repository.id ||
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
    <HeroTooltip
      delay={400}
      isDisabled={enableAccessibleListToolTips() || !aheadBehindTooltip}
    >
      <HeroTooltip.Trigger
        role="presentation"
        tabIndex={-1}
        className="ahead-behind"
      >
        {ahead > 0 && <Octicon symbol={octicons.arrowUp} />}
        {behind > 0 && <Octicon symbol={octicons.arrowDown} />}
      </HeroTooltip.Trigger>
      <HeroTooltip.Content>
        <div className="tooltip-content">{aheadBehindTooltip}</div>
      </HeroTooltip.Content>
    </HeroTooltip>
  )
}

const renderChangesIndicator = () => {
  return (
    <HeroTooltip delay={400} isDisabled={enableAccessibleListToolTips()}>
      <HeroTooltip.Trigger
        role="presentation"
        tabIndex={-1}
        className="change-indicator-wrapper"
        render={props => <span {...props} />}
      >
        <Octicon symbol={octicons.dotFill} />
      </HeroTooltip.Trigger>
      <HeroTooltip.Content>
        <div className="tooltip-content">此仓库有未提交的更改。</div>
      </HeroTooltip.Content>
    </HeroTooltip>
  )
}

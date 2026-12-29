import { Chip } from '../lib/antd-ui/chip'
import { Button } from '../lib/antd-ui/button'
import { Tooltip } from '../lib/antd-ui/tooltip'
import {
  copy as copyIcon,
  check as copiedIcon,
} from '../octicons/octicons.generated'
import { copyText } from '../lib/copy-text'
import { controlAttributes } from '../lib/aria-types'
import { Link } from '../lib/antd-ui/link'
import { openExternalLink } from '../lib/open-external-link'
import { Surface } from '../lib/antd-ui/surface'
import React from 'react'
import { parseRepositoryIdentifier } from '../../lib/remote-parsing'
import { ISubmoduleDiff } from '../../models/diff'

import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'
import { SuggestedAction } from '../suggested-actions'


import { shortenSHA } from '../../models/commit'

type SubmoduleItemIcon =
  | {
      readonly octicon: typeof octicons.info
      readonly className: 'info-icon'
    }
  | {
      readonly octicon: typeof octicons.diffModified
      readonly className: 'modified-icon'
    }
  | {
      readonly octicon: typeof octicons.diffAdded
      readonly className: 'added-icon'
    }
  | {
      readonly octicon: typeof octicons.diffRemoved
      readonly className: 'removed-icon'
    }
  | {
      readonly octicon: typeof octicons.fileDiff
      readonly className: 'untracked-icon'
    }

interface ISubmoduleDiffProps {
  readonly onOpenSubmodule?: (fullPath: string) => void
  readonly diff: ISubmoduleDiff

  /**
   * Whether the diff is readonly, e.g., displaying a historical diff, or the
   * diff's content can be committed, e.g., displaying a change in the working
   * directory.
   */
  readonly readOnly: boolean
}

export class SubmoduleDiff extends React.Component<ISubmoduleDiffProps> {
  public constructor(props: ISubmoduleDiffProps) {
    super(props)
  }

  public render() {
    return (
      <Surface className="changes-interstitial submodule-diff">
        <div className="content submodule-diff-content">
          <div className="interstitial-header">
            <div className="text">
              <h1>子模块更改</h1>
            </div>
          </div>
          {this.renderSubmoduleInfo()}
          {this.renderCommitChangeInfo()}
          {this.renderSubmodulesChangesInfo()}
          {this.renderOpenSubmoduleAction()}
        </div>
      </Surface>
    )
  }

  private renderSubmoduleInfo() {
    if (this.props.diff.url === null) {
      return null
    }

    const repoIdentifier = parseRepositoryIdentifier(this.props.diff.url)
    if (repoIdentifier === null) {
      return null
    }

    const hostname =
      repoIdentifier.hostname === 'github.com'
        ? ''
        : ` (${repoIdentifier.hostname})`

    return this.renderSubmoduleDiffItem(
      { octicon: octicons.info, className: 'info-icon' },
      <>
        此子模块基于仓库{' '}
        <Link
          href={`https://${repoIdentifier.hostname}/${repoIdentifier.owner}/${repoIdentifier.name}`}
          className="link-button-component"
          onClick={openExternalLink}
        >
          {repoIdentifier.owner}/{repoIdentifier.name}
          {hostname}
        </Link>
        。
      </>
    )
  }

  private renderCommitChangeInfo() {
    const { diff, readOnly } = this.props
    const { oldSHA, newSHA } = diff

    const verb = readOnly ? '曾' : '已'
    const suffix = readOnly ? '' : '。此更改可以提交到父仓库。'

    if (oldSHA !== null && newSHA !== null) {
      return this.renderSubmoduleDiffItem(
        { octicon: octicons.diffModified, className: 'modified-icon' },
        <>
          此子模块的提交从 {this.renderCommitSHA(oldSHA, 'previous')}变更为{' '}
          {this.renderCommitSHA(newSHA, 'new')}。{suffix}
        </>
      )
    } else if (oldSHA === null && newSHA !== null) {
      return this.renderSubmoduleDiffItem(
        { octicon: octicons.diffAdded, className: 'added-icon' },
        <>
          此子模块{verb}添加，指向提交 {this.renderCommitSHA(newSHA)}。{suffix}
        </>
      )
    } else if (oldSHA !== null && newSHA === null) {
      return this.renderSubmoduleDiffItem(
        { octicon: octicons.diffRemoved, className: 'removed-icon' },
        <>
          此子模块{verb}移除，移除前指向提交 {this.renderCommitSHA(oldSHA)}。
          {suffix}
        </>
      )
    }

    return null
  }

  private renderCommitSHA(sha: string, which?: 'previous' | 'new') {
    const whichInfix =
      which === undefined ? '' : which === 'previous' ? '之前的' : '新的'

    return (
      <>
        <Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>{shortenSHA(sha)}</Chip>
        <Tooltip delay={400}>
          <Button
            variant="ghost"
            className="button-component copy-button"
            onPress={event => copyText(event.target, sha)}
            {...controlAttributes({ label: `复制完整的${whichInfix} SHA` })}
          >
            <Octicon symbol={copyIcon} className="copy-icon" height={24} />
            <Octicon
              symbol={copiedIcon}
              className="copied-icon"
              height={24}
            />
            <span role="status" className="sr-only" />
          </Button>
          <Tooltip.Content>{`复制完整的${whichInfix} SHA`}</Tooltip.Content>
        </Tooltip>
      </>
    )
  }

  private renderSubmodulesChangesInfo() {
    const { diff } = this.props

    if (!diff.status.untrackedChanges && !diff.status.modifiedChanges) {
      return null
    }

    const changes =
      diff.status.untrackedChanges && diff.status.modifiedChanges
        ? '已修改且未跟踪'
        : diff.status.untrackedChanges
          ? '未跟踪'
          : '已修改'

    return this.renderSubmoduleDiffItem(
      { octicon: octicons.fileDiff, className: 'untracked-icon' },
      <>
        此子模块包含{changes}
        更改。要将这些更改纳入父仓库，必须先在子模块中提交。
      </>
    )
  }

  private renderSubmoduleDiffItem(
    icon: SubmoduleItemIcon,
    content: React.ReactElement
  ) {
    return (
      <div className="item submodule-diff-item">
        <Octicon symbol={icon.octicon} className={icon.className} />
        <div className="content submodule-diff-item-content">{content}</div>
      </div>
    )
  }

  private renderOpenSubmoduleAction() {
    // If no url is found for the submodule, it means it can't be opened
    // This happens if the user is looking at an old commit which references
    // a submodule that got later deleted.
    if (this.props.diff.url === null) {
      return null
    }

    return (
      <span>
        <SuggestedAction
          title="在 GitHub Desktop 中打开此子模块"
          description="你可以像管理普通仓库一样在 GitHub Desktop 中打开此子模块，并管理和提交其中的更改。"
          buttonText="打开仓库"
          type="primary"
          onClick={this.onOpenSubmoduleClick}
        />
      </span>
    )
  }

  private onOpenSubmoduleClick = () => {
    this.props.onOpenSubmodule?.(this.props.diff.fullPath)
  }
}

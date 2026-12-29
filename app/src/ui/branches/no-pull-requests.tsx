import { Chip } from '../lib/antd-ui/chip'
import { Button } from '../lib/antd-ui/button'
import * as React from 'react'
import { encodePathAsUrl } from '../../lib/path'


const BlankSlateImage = encodePathAsUrl(
  __dirname,
  'static/empty-no-pull-requests.svg'
)

interface INoPullRequestsProps {
  /** The name of the repository. */
  readonly repositoryName: string

  /** Is the default branch currently checked out? */
  readonly isOnDefaultBranch: boolean

  /** Is this component being rendered due to a search? */
  readonly isSearch: boolean

  /* Called when the user wants to create a new branch. */
  readonly onCreateBranch: () => void

  /** Called when the user wants to create a pull request. */
  readonly onCreatePullRequest: () => void

  /** Are we currently loading pull requests? */
  readonly isLoadingPullRequests: boolean
}

/** The placeholder for when there are no open pull requests. */
export class NoPullRequests extends React.Component<INoPullRequestsProps, {}> {
  public render() {
    return (
      <div className="no-pull-requests">
        <img src={BlankSlateImage} className="blankslate-image" alt="" />
        {this.renderTitle()}
        {this.renderCallToAction()}
      </div>
    )
  }

  private renderTitle() {
    if (this.props.isSearch) {
      return <div className="title pull-request-search-empty-title">未找到匹配的拉取请求</div>
    } else if (this.props.isLoadingPullRequests) {
      return <div className="title pull-request-loading-title">请稍候</div>
    } else {
      return (
        <div className="pull-request-empty-summary">
          <div className="title pull-request-empty-title">暂无拉取请求</div>
          <div className="no-prs">
            <Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>{this.props.repositoryName}</Chip> 当前没有开放的拉取请求。
          </div>
        </div>
      )
    }
  }

  private renderCallToAction() {
    if (this.props.isLoadingPullRequests) {
      return <div className="call-to-action pull-request-loading-message">正在加载拉取请求…</div>
    }

    if (this.props.isOnDefaultBranch) {
      return (
        <div className="call-to-action pull-request-create-branch-prompt">
          你可以
          <Button
            variant="ghost"
            className="link-button-component"
            onClick={this.props.onCreateBranch}
          >
            新建分支
          </Button>
          开始新的工作。
        </div>
      )
    } else {
      return (
        <div className="call-to-action pull-request-create-prompt">
          要从当前分支
          <Button
            variant="ghost"
            className="link-button-component"
            onClick={this.props.onCreatePullRequest}
          >
            创建拉取请求
          </Button>
          吗？
        </div>
      )
    }
  }
}

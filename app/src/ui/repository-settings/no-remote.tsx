import { Button, Typography } from 'antd'
import { openExternalLink } from '../lib/open-external-link'

import * as React from 'react'

const HelpURL = 'https://help.github.com/articles/about-remote-repositories/'

interface INoRemoteProps {
  /** The function to call when the users chooses to publish. */
  readonly onPublish: () => void
}

/** The component for when a repository has no remote. */
export class NoRemote extends React.Component<INoRemoteProps, {}> {
  public render() {
    return (
      <div className="row-component call-to-action repository-remote-publish-prompt">
        <div className="no-remote-publish-message">
          将此仓库发布到 GitHub。需要帮助？
          <Typography.Link href={HelpURL} onClick={openExternalLink}>
            了解远程仓库
          </Typography.Link>
        </div>
        <Button
          type="primary"
          className="button-component action-button"
          onClick={this.props.onPublish}
        >
          发布
        </Button>
      </div>
    )
  }
}

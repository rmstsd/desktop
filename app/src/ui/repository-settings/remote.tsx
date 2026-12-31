import { Form, Input } from 'antd'
import { showEditMenu } from '../lib/edit-menu'

import * as React from 'react'
import { IRemote } from '../../models/remote'

interface IRemoteProps {
  /** The remote being shown. */
  readonly remote: IRemote

  /** The function to call when the remote URL is changed by the user. */
  readonly onRemoteUrlChanged: (url: string) => void
}

/** The Remote component. */
export class Remote extends React.Component<IRemoteProps, {}> {
  public render() {
    const remote = this.props.remote
    return (
      <Form.Item
        className="repository-remote-field"
        label={`主远程仓库（${remote.name}）的 URL`}
        htmlFor="remote-url"
        style={{ marginBottom: 0 }}
      >
        <Input
          placeholder="远程仓库 URL"
          spellCheck={false}
          onContextMenu={showEditMenu}
          value={remote.url}
          onChange={event =>
            this.props.onRemoteUrlChanged(event.currentTarget.value)
          }
          id="remote-url"
        />
      </Form.Item>
    )
  }
}

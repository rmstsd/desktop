import { Label } from '../lib/antd-ui/label'
import { showEditMenu } from '../lib/edit-menu'
import { TextField } from '../lib/antd-ui/textfield'
import { Input } from '../lib/antd-ui/input'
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
      <TextField
        className="text-box-component"
        onChange={this.props.onRemoteUrlChanged}
        value={remote.url}
      >
        <Label>{`主远程仓库（${remote.name}）的 URL`}</Label>
        <Input
          placeholder="远程仓库 URL"
          spellCheck={false}
          onContextMenu={showEditMenu}
        />
      </TextField>
    )
  }
}

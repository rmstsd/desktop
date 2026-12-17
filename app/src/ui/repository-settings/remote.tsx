import * as React from 'react'
import { IRemote } from '../../models/remote'
import { TextBox } from '../lib/text-box'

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
      <TextBox
        placeholder="远程仓库 URL"
        label={`主远程仓库（${remote.name}）的 URL`}
        value={remote.url}
        onValueChanged={this.props.onRemoteUrlChanged}
      />
    )
  }
}

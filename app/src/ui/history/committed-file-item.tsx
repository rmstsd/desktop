import * as React from 'react'

import { CommittedFileChange } from '../../models/status'
import { fileTreeIndent, FileListLabel } from '../lib/file-tree'

interface ICommittedFileItemProps {
  readonly availableWidth: number
  readonly file: CommittedFileChange
  readonly treeDepth?: number
  readonly focused: boolean
}

export class CommittedFileItem extends React.Component<ICommittedFileItemProps> {
  public render() {
    const { file, focused, treeDepth, availableWidth } = this.props

    return (
      <div
        className="file committed-file-entry"
        style={fileTreeIndent(treeDepth)}
      >
        <FileListLabel
          path={file.path}
          status={file.status}
          treeView={treeDepth !== undefined}
          availableWidth={availableWidth}
          focused={focused}
        />
      </div>
    )
  }
}

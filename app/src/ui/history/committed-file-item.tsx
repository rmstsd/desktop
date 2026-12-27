import { Tooltip } from '../lib/antd-ui/tooltip'
import * as React from 'react'

import { CommittedFileChange } from '../../models/status'
import { mapStatus } from '../../lib/status'
import { fileTreeIndent, FileTreeLabel } from '../lib/file-tree'
import { PathLabel } from '../lib/path-label'
import { Octicon, iconForStatus } from '../octicons'

interface ICommittedFileItemProps {
  readonly availableWidth: number
  readonly file: CommittedFileChange
  readonly treeDepth?: number
  readonly focused: boolean
}

export class CommittedFileItem extends React.Component<ICommittedFileItemProps> {
  public render() {
    const { file, focused, treeDepth } = this.props
    const { status } = file
    const fileStatus = mapStatus(status)

    const listItemPadding = 10 * 2
    const statusWidth = 16
    const filePathPadding = 5
    const availablePathWidth =
      this.props.availableWidth -
      listItemPadding -
      filePathPadding -
      statusWidth

    return (
      <div className="file" style={fileTreeIndent(treeDepth)}>
        {treeDepth !== undefined ? (
          <FileTreeLabel path={file.path} status={status} />
        ) : (
          <PathLabel
            path={file.path}
            status={status}
            availableWidth={availablePathWidth}
            ariaHidden
          />
        )}
        <Tooltip
          delay={400}
          isDisabled={!fileStatus}
          isOpen={focused || undefined}
        >
          <Tooltip.Trigger
            role="presentation"
            tabIndex={-1}
            render={props => <span {...props} />}
          >
            <Octicon
              symbol={iconForStatus(status)}
              className={'status status-' + fileStatus.toLowerCase()}
            />
          </Tooltip.Trigger>
          <Tooltip.Content placement="top">
            <div className="tooltip-content">{fileStatus}</div>
          </Tooltip.Content>
        </Tooltip>
      </div>
    )
  }
}

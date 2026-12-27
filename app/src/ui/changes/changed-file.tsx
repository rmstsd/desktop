import { Checkbox, Tooltip } from 'antd'
import * as React from 'react'

import { PathLabel } from '../lib/path-label'
import { fileTreeIndent, FileTreeLabel } from '../lib/file-tree'
import { FileStatus } from '../lib/file-status'

import { mapStatus } from '../../lib/status'
import { WorkingDirectoryFileChange } from '../../models/status'

import { AriaLiveContainer } from '../accessibility/aria-live-container'
import { IMatches } from '../../lib/fuzzy-find'

interface IChangedFileProps {
  readonly file: WorkingDirectoryFileChange
  readonly treeDepth?: number
  readonly include: boolean | null
  readonly availableWidth: number
  readonly disableSelection: boolean
  readonly checkboxTooltip?: string
  readonly focused: boolean
  /** The characters in the file path to highlight */
  readonly matches?: IMatches
  readonly onIncludeChanged: (
    file: WorkingDirectoryFileChange,
    include: boolean
  ) => void
}

/** a changed file in the working directory for a given repository */
export class ChangedFile extends React.Component<IChangedFileProps, {}> {
  private handleCheckboxChange = (include: boolean) => {
    if (this.props.disableSelection) {
      return
    }
    this.props.onIncludeChanged(this.props.file, include)
  }

  public render() {
    const {
      file,
      availableWidth,
      disableSelection,
      checkboxTooltip,
      focused,
      matches,
      treeDepth,
    } = this.props
    const { status, path } = file

    const listItemPadding = 10 * 2
    const checkboxWidth = 20
    const statusWidth = 16
    const filePadding = 5

    const availablePathWidth =
      availableWidth -
      listItemPadding -
      checkboxWidth -
      filePadding -
      statusWidth

    const includedText =
      this.props.include === true
        ? 'included'
        : this.props.include === null
          ? 'partially included'
          : 'not included'

    const pathScreenReaderMessage = `${path} ${mapStatus(
      status
    )} ${includedText}`

    return (
      <div className="file" style={fileTreeIndent(treeDepth)}>
        <Tooltip
          title={checkboxTooltip}
          mouseEnterDelay={0.4}
          placement="right"
        >
          <span
            style={{ display: 'flex' }}
            onDoubleClick={event => event.stopPropagation()}
          >
            <Checkbox
              className="checkbox-component"
              checked={this.props.include === true}
              indeterminate={this.props.include === null}
              disabled={disableSelection}
              onChange={event =>
                this.handleCheckboxChange(event.target.checked)
              }
              tabIndex={-1}
            />
          </span>
        </Tooltip>

        {treeDepth !== undefined ? (
          <FileTreeLabel path={path} status={status} matches={matches} />
        ) : (
          <PathLabel
            path={path}
            status={status}
            availableWidth={availablePathWidth}
            ariaHidden
            matches={matches}
          />
        )}

        <AriaLiveContainer message={pathScreenReaderMessage} />
        <FileStatus status={status} focused={focused} />
      </div>
    )
  }
}

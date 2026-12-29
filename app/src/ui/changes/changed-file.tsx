import { Checkbox, Tooltip } from 'antd'
import * as React from 'react'

import { fileTreeIndent, FileListLabel } from '../lib/file-tree'

import { mapStatus } from '../../lib/status'
import type { ManualConflictResolution } from '../../models/manual-conflict-resolution'
import { WorkingDirectoryFileChange } from '../../models/status'

import { AriaLiveContainer } from '../accessibility/aria-live-container'
import { IMatches } from '../../lib/fuzzy-find'

interface IChangedFileProps {
  readonly file: WorkingDirectoryFileChange
  readonly manualResolution?: ManualConflictResolution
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

    const checkboxWidth = 20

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
      <div
        className="file working-tree-file-entry"
        style={fileTreeIndent(treeDepth)}
      >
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

        <FileListLabel
          path={path}
          status={status}
          manualResolution={this.props.manualResolution}
          treeView={treeDepth !== undefined}
          availableWidth={availableWidth - checkboxWidth}
          focused={focused}
          matches={matches}
        />

        <AriaLiveContainer message={pathScreenReaderMessage} />
      </div>
    )
  }
}

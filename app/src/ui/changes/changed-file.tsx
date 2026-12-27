import { Tooltip } from '../lib/antd-ui/tooltip'
import { Checkbox } from '../lib/antd-ui/checkbox'
import * as React from 'react'

import { PathLabel } from '../lib/path-label'
import { fileTreeIndent, FileTreeLabel } from '../lib/file-tree'
import { Octicon, iconForStatus } from '../octicons'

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

  private get checkboxValue(): boolean | 'mixed' {
    if (this.props.include === true) {
      return true
    } else if (this.props.include === false) {
      return false
    } else {
      return 'mixed'
    }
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
    const fileStatus = mapStatus(status)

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
        : this.props.include === undefined
          ? 'partially included'
          : 'not included'

    const pathScreenReaderMessage = `${path} ${mapStatus(
      status
    )} ${includedText}`

    return (
      <div className="file" style={fileTreeIndent(treeDepth)}>
        <Tooltip delay={400} isDisabled={!checkboxTooltip}>
          <Tooltip.Trigger role="presentation" tabIndex={-1}>
            <Checkbox
              className="checkbox-component"
              isSelected={this.checkboxValue !== false}
              isIndeterminate={this.checkboxValue === 'mixed'}
              isDisabled={disableSelection}
              onChange={this.handleCheckboxChange}
              onDoubleClick={event => event.stopPropagation()}
              excludeFromTabOrder
            >
              <Checkbox.Content>
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
              </Checkbox.Content>
            </Checkbox>
          </Tooltip.Trigger>
          <Tooltip.Content placement="right">
            <div className="tooltip-content">{checkboxTooltip}</div>
          </Tooltip.Content>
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
          <Tooltip.Content placement="right">
            <div className="tooltip-content">{fileStatus}</div>
          </Tooltip.Content>
        </Tooltip>
      </div>
    )
  }
}

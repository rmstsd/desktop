import * as React from 'react'
import { PathLabel } from '../lib/path-label'
import { AppFileStatus } from '../../models/status'
import type { ManualConflictResolution } from '../../models/manual-conflict-resolution'
import { IDiff, DiffType } from '../../models/diff'
import { Flex } from 'antd'
import { FileIcon, FileStatusLabel } from '../lib/file-status'
import { desktopToken as token } from '../lib/antd-theme'
import { DiffOptions } from './diff-options'

interface IDiffHeaderProps {
  readonly path: string
  readonly status: AppFileStatus
  readonly manualResolution?: ManualConflictResolution
  readonly diff: IDiff | null

  /** Whether we should display side by side diffs. */
  readonly showSideBySideDiff: boolean

  /** Called when the user changes the side by side diffs setting. */
  readonly onShowSideBySideDiffChanged: (checked: boolean) => void

  /** Whether we should hide whitespace in diffs. */
  readonly hideWhitespaceInDiff: boolean

  /** Called when the user changes the hide whitespace in diffs setting. */
  readonly onHideWhitespaceInDiffChanged: (checked: boolean) => Promise<void>

  /** Only working directory diffs allow selecting individual lines. */
  readonly isInteractiveDiff: boolean
}

/** Displays information about a file */
export class DiffHeader extends React.Component<IDiffHeaderProps, {}> {
  public render() {
    const { status, manualResolution } = this.props
    return (
      <Flex
        className="file-diff-header"
        align="center"
        wrap={true}
        gap={token.marginXXS}
        style={{
          flex: 'none',
          minWidth: 0,
          paddingInline: token.paddingXS,
          paddingBlock: token.paddingXXS,
          borderBottom: `${token.lineWidth}px solid ${token.colorBorderSecondary}`,
        }}
      >
        <Flex
          className="file-diff-identity"
          align="center"
          gap={token.marginXXS}
          flex="1 1 12em"
          style={{ minWidth: 0, minHeight: token.controlHeightSM }}
        >
          <FileIcon status={status} manualResolution={manualResolution} />
          <div
            className="file-diff-path"
            style={{
              flex: 1,
              minWidth: 0,
              fontWeight: token.fontWeightStrong,
              userSelect: 'text',
            }}
          >
            <PathLabel path={this.props.path} status={status} />
          </div>
          <FileStatusLabel
            status={status}
            manualResolution={manualResolution}
          />
        </Flex>
        {this.renderDiffOptions()}
      </Flex>
    )
  }

  private renderDiffOptions() {
    if (this.props.diff?.kind === DiffType.Submodule) {
      return null
    }

    return (
      <DiffOptions
        isInteractiveDiff={this.props.isInteractiveDiff}
        onHideWhitespaceChangesChanged={
          this.props.onHideWhitespaceInDiffChanged
        }
        hideWhitespaceChanges={this.props.hideWhitespaceInDiff}
        onShowSideBySideDiffChanged={this.props.onShowSideBySideDiffChanged}
        showSideBySideDiff={this.props.showSideBySideDiff}
      />
    )
  }
}

import * as React from 'react'
import { PathLabel } from '../lib/path-label'
import { AppFileStatus } from '../../models/status'
import { IDiff, DiffType } from '../../models/diff'
import { Flex } from 'antd'
import { FileStatus } from '../lib/file-status'
import { desktopToken as token } from '../lib/antd-theme'
import { Octicon } from '../octicons'
import { fileCode } from '../octicons/octicons.generated'
import { DiffOptions } from './diff-options'

interface IDiffHeaderProps {
  readonly path: string
  readonly status: AppFileStatus
  readonly diff: IDiff | null

  /** Whether we should display side by side diffs. */
  readonly showSideBySideDiff: boolean

  /** Called when the user changes the side by side diffs setting. */
  readonly onShowSideBySideDiffChanged: (checked: boolean) => void

  /** Whether we should hide whitespace in diffs. */
  readonly hideWhitespaceInDiff: boolean

  /** Called when the user changes the hide whitespace in diffs setting. */
  readonly onHideWhitespaceInDiffChanged: (checked: boolean) => Promise<void>

  /** Called when the user opens the diff options popover */
  readonly onDiffOptionsOpened: () => void
}

/** Displays information about a file */
export class DiffHeader extends React.Component<IDiffHeaderProps, {}> {
  public render() {
    return (
      <Flex
        align="center"
        gap={token.marginXS}
        style={{
          flex: 'none',
          minWidth: 0,
          paddingInline: token.paddingSM,
          height: token.controlHeight + token.padding,
          borderBottom: `1px solid ${token.colorBorderSecondary}`,
        }}
      >
        <Octicon symbol={fileCode} />
        <div
          style={{
            flex: 1,
            minWidth: 0,
            fontWeight: token.fontWeightStrong,
            userSelect: 'text',
          }}
        >
          <PathLabel path={this.props.path} status={this.props.status} />
        </div>
        <FileStatus status={this.props.status} showLabel={true} />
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
        isInteractiveDiff={true}
        onHideWhitespaceChangesChanged={
          this.props.onHideWhitespaceInDiffChanged
        }
        hideWhitespaceChanges={this.props.hideWhitespaceInDiff}
        onShowSideBySideDiffChanged={this.props.onShowSideBySideDiffChanged}
        showSideBySideDiff={this.props.showSideBySideDiff}
        onDiffOptionsOpened={this.props.onDiffOptionsOpened}
      />
    )
  }
}

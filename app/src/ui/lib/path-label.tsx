import * as React from 'react'

import { AppFileStatus, AppFileStatusKind } from '../../models/status'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'
import { PathText } from './path-text'
import type { IMatches } from '../../lib/fuzzy-find'

interface IPathLabelProps {
  /** the current path of the file */
  readonly path: string
  /** the type of change applied to the file */
  readonly status: AppFileStatus

  /** The characters in the file path to highlight */
  readonly matches?: IMatches
}

/**
 * Render the path details for a given file.
 *
 * For renames, this will render the old path as well as the current path.
 * For other scenarios, only the current path is rendered.
 *
 */
export class PathLabel extends React.Component<IPathLabelProps, {}> {
  public render() {
    const { path, status, matches } = this.props
    const hasOldPath =
      status.kind === AppFileStatusKind.Renamed ||
      status.kind === AppFileStatusKind.Copied
    return (
      <span className="path-label-component">
        {hasOldPath && (
          <>
            <PathText path={status.oldPath} />
            <Octicon className="rename-arrow" symbol={octicons.arrowRight} />
          </>
        )}
        <PathText path={path} matches={matches} />
      </span>
    )
  }
}

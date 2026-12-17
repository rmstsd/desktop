import * as React from 'react'
import { assertNever } from '../../lib/fatal-error'
import { MultiCommitOperationKind } from '../../models/multi-commit-operation'
import { Squash } from './squash'
import { IMultiCommitOperationProps } from './base-multi-commit-operation'
import { Merge } from './merge'
import { Reorder } from './reorder'
import { CherryPick } from './cherry-pick'
import { Rebase } from './rebase'

/** A component for managing the views of a multi commit operation. */
export class MultiCommitOperation extends React.Component<IMultiCommitOperationProps> {
  public render() {
    const { kind } = this.props.state.operationDetail
    switch (kind) {
      case MultiCommitOperationKind.CherryPick:
        return <CherryPick {...this.props} />
      case MultiCommitOperationKind.Rebase:
        return <Rebase {...this.props} />
      case MultiCommitOperationKind.Merge:
        return <Merge {...this.props} />
      case MultiCommitOperationKind.Squash:
        return <Squash {...this.props} />
      case MultiCommitOperationKind.Reorder:
        return <Reorder {...this.props} />
      default:
        return assertNever(
          kind,
          `Unknown multi commit operation kind of ${kind}.`
        )
    }
  }
}

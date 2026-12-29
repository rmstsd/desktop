import { Button } from '../lib/antd-ui/button'
import * as React from 'react'
import { encodePathAsUrl } from '../../lib/path'

import { KeyboardShortcut } from '../keyboard-shortcut/keyboard-shortcut'

const BlankSlateImage = encodePathAsUrl(
  __dirname,
  'static/empty-no-branches.svg'
)

interface INoBranchesProps {
  /** The callback to invoke when the user wishes to create a new branch */
  readonly onCreateNewBranch: () => void
  /** True to display the UI elements for creating a new branch, false to hide them */
  readonly canCreateNewBranch: boolean
  /** Optional: No branches message */
  readonly noBranchesMessage?: string | React.JSX.Element
}

export class NoBranches extends React.Component<INoBranchesProps> {
  public render() {
    if (this.props.canCreateNewBranch) {
      return (
        <div className="no-branches">
          <img src={BlankSlateImage} className="blankslate-image" alt="" />

          <div className="title branch-search-empty-title">未找到匹配的分支</div>

          <div className="subtitle branch-search-create-prompt">要新建分支吗？</div>

          <Button
            variant="primary"
            className="button-component create-branch-button"
            type="submit"
            render={props => (
              <button
                {...props}
                onClickCapture={this.props.onCreateNewBranch}
              />
            )}
          >
            新建分支
          </Button>

          <div className="protip branch-creation-shortcut-hint">
            在应用中按{' '}
            <KeyboardShortcut
              darwinKeys={['⌘', '⇧', 'N']}
              keys={['Ctrl', 'Shift', 'N']}
            />{' '}
            即可快速新建分支。
          </div>
        </div>
      )
    }

    return (
      <div className="no-branches">
        {this.props.noBranchesMessage ?? '未找到匹配的分支'}
      </div>
    )
  }
}

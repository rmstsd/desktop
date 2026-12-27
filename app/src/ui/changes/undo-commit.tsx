import { Button } from '../lib/antd-ui/button'
import { Tooltip } from '../lib/antd-ui/tooltip'
import * as React from 'react'

import { Commit } from '../../models/commit'
import { RichText } from '../lib/rich-text'
import { RelativeTime } from '../relative-time'

interface IUndoCommitProps {
  readonly nodeRef?: React.Ref<HTMLDivElement>

  /** The function to call when the Undo button is clicked. */
  readonly onUndo: () => void

  /** The commit to undo. */
  readonly commit: Commit

  /** whether a push, pull or fetch is in progress */
  readonly isPushPullFetchInProgress: boolean

  /** whether a committing is in progress */
  readonly isCommitting: boolean
}

/** The Undo Commit component. */
export class UndoCommit extends React.Component<IUndoCommitProps, {}> {
  public render() {
    const disabled =
      this.props.isPushPullFetchInProgress || this.props.isCommitting
    const title = disabled ? '仓库正在更新，暂时无法撤销' : undefined

    const authorDate = this.props.commit.author.date
    return (
      <div
        ref={this.props.nodeRef}
        id="undo-commit"
        role="group"
        aria-label="撤销提交"
      >
        <div className="commit-info">
          <div className="ago">
            <RelativeTime date={authorDate} />
            提交
          </div>
          <RichText
            className="summary"
            text={this.props.commit.summary}
            renderUrlsAsLinks={false}
          />
        </div>
        <div className="actions">
          <Tooltip delay={400} isDisabled={!title}>
            <Button
              variant="secondary"
              className="button-component small-button"
              size="sm"
              isDisabled={disabled}
              onClick={this.props.onUndo}
            >
              撤销
            </Button>
            <Tooltip.Content>{title}</Tooltip.Content>
          </Tooltip>
        </div>
      </div>
    )
  }
}

import { Button, Tooltip } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import * as React from 'react'

import { Commit } from '../../models/commit'
import { RichText } from '../lib/rich-text'
import { formatDate } from '../../lib/format-date'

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

    const timestamp = formatDate(this.props.commit.author.date)
    return (
      <div
        className="undo-commit-panel"
        ref={this.props.nodeRef}
        id="undo-commit"
        style={{
          borderTop: `1px solid ${token.colorBorderSecondary}`,
          background: token.colorBgLayout,
        }}
        role="group"
        aria-label="撤销提交"
      >
        <div className="commit-info">
          <div
            className="ago"
            title={timestamp}
            style={{ color: token.colorTextSecondary }}
          >
            提交于 <time>{timestamp}</time>
          </div>
          <RichText
            className="summary"
            text={this.props.commit.summary}
            renderUrlsAsLinks={false}
          />
        </div>
        <div className="actions undo-commit-actions">
          <Tooltip title={title}>
            <Button
              size="small"
              disabled={disabled}
              onClick={this.props.onUndo}
            >
              撤销
            </Button>
          </Tooltip>
        </div>
      </div>
    )
  }
}

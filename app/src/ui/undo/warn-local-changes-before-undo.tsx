import { Button, Checkbox, Flex, Form, Spin, Typography } from 'antd'
import { dialogStyles, formStyles } from '../lib/antd-theme'
import { ModalHost } from '../window/modal-host'

import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { cancelOnSubmit, confirmAction } from '../dialog/form-actions'

import * as React from 'react'

import { Repository } from '../../models/repository'
import { Dispatcher } from '../dispatcher'

import { Commit } from '../../models/commit'

interface IWarnLocalChangesBeforeUndoProps {
  readonly dispatcher: Dispatcher
  readonly repository: Repository
  readonly commit: Commit
  readonly isWorkingDirectoryClean: boolean
  readonly confirmUndoCommit: boolean
  readonly onDismissed: () => void
}

interface IWarnLocalChangesBeforeUndoState {
  readonly isLoading: boolean
  readonly confirmUndoCommit: boolean
}

/**
 * Dialog that alerts user that there are uncommitted changes in the working
 * directory where they are gonna be undoing a commit.
 */
export class WarnLocalChangesBeforeUndo extends React.Component<
  IWarnLocalChangesBeforeUndoProps,
  IWarnLocalChangesBeforeUndoState
> {
  public constructor(props: IWarnLocalChangesBeforeUndoProps) {
    super(props)
    this.state = {
      isLoading: false,
      confirmUndoCommit: props.confirmUndoCommit,
    }
  }

  public render() {
    const title = '撤销提交'

    return (
      <ModalHost
        id="warn-local-changes-before-undo"
        onDismissed={this.props.onDismissed}
        onSubmit={this.onSubmit}
        role="alertdialog"
        ariaDescribedBy="undo-warning-message"
        className="warning"
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Flex className="dialog-header" style={dialogStyles.header}>
              <Typography.Title
                id={headingId}
                level={4}
                style={dialogStyles.heading}
              >
                {title}
              </Typography.Title>
              {this.state.isLoading && <Spin size="small" />}
              <Button
                type="text"
                size="small"
                className="close"
                onClick={dismiss}
              >
                <span className="sr-only">关闭</span>
                <Octicon symbol={closeIcon} />
              </Button>
            </Flex>
            <Form layout="vertical" onFinish={() => submit()} onReset={dismiss}>
              <fieldset
                disabled={this.state.isLoading}
                style={formStyles.fieldset}
              >
                {this.getWarningDialog()}
                <Flex
                  className="dialog-footer button-group destructive"
                  style={dialogStyles.footer}
                >
                  <Button htmlType="submit" onClickCapture={cancelOnSubmit}>
                    取消
                  </Button>
                  <Button type="primary" onClick={confirmAction}>
                    继续
                  </Button>
                </Flex>
              </fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private getWarningDialog() {
    if (this.props.commit.isMergeCommit) {
      return this.getMergeCommitWarningDialog()
    }
    return (
      <Flex className="dialog-content" vertical style={dialogStyles.body}>
        <div
          id="undo-warning-message"
          className="row-component undo-local-changes-warning"
        >
          你有尚未提交的更改。撤销此提交可能会丢失部分更改。确定要继续吗？
        </div>
        <div className="row-component undo-warning-preference">
          <Checkbox
            className="checkbox-component"
            checked={!this.state.confirmUndoCommit}
            onChange={event =>
              this.onConfirmUndoCommitChanged(event.target.checked)
            }
          >
            不再显示此提示
          </Checkbox>
        </div>
      </Flex>
    )
  }

  private getMergeCommitWarningDialog() {
    if (this.props.isWorkingDirectoryClean) {
      return (
        <Flex className="dialog-content" vertical style={dialogStyles.body}>
          <p>{this.getMergeCommitUndoWarningText()}</p>
          <p>确定要继续吗？</p>
        </Flex>
      )
    }
    return (
      <Flex className="dialog-content" vertical style={dialogStyles.body}>
        <p>你有尚未提交的更改。撤销此合并提交可能会丢失部分更改。</p>
        <p>{this.getMergeCommitUndoWarningText()}</p>
        <p>确定要继续吗？</p>
      </Flex>
    )
  }

  private getMergeCommitUndoWarningText() {
    return `撤销合并提交后，合并带来的更改会保留在工作目录中。再次提交会创建一个全新的提交，原合并提交将丢失，合入分支的提交也可能从当前分支的历史记录中消失。`
  }

  private onSubmit = async () => {
    const { dispatcher, repository, commit, onDismissed } = this.props
    this.setState({ isLoading: true })

    try {
      dispatcher.setConfirmUndoCommitSetting(this.state.confirmUndoCommit)
      await dispatcher.undoCommit(repository, commit, false)
    } finally {
      this.setState({ isLoading: false })
    }

    onDismissed()
  }

  private onConfirmUndoCommitChanged = (checked: boolean) => {
    const value = !checked

    this.setState({ confirmUndoCommit: value })
  }
}

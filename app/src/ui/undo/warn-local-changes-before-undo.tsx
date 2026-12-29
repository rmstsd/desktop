import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'
import { Spinner } from '../lib/antd-ui/spinner'

import { Checkbox } from '../lib/antd-ui/checkbox'
import { Label } from '../lib/antd-ui/label'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button } from '../lib/antd-ui/button'
import {
  cancelOnSubmit,
  interceptFormClick,
  confirmAction,
} from '../dialog/form-actions'
import { Modal } from '../lib/antd-ui/modal'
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
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                {title}
              </Modal.Heading>
              {this.state.isLoading && <Spinner className="icon" size="sm" />}
              <Button
                variant="ghost"
                size="sm"
                className="close"
                onPress={dismiss}
              >
                <span className="sr-only">关闭</span>
                <Octicon symbol={closeIcon} />
              </Button>
            </Modal.Header>
            <Form onSubmit={submit} onReset={dismiss}>
              <Fieldset
                render={props => (
                  <fieldset {...props} disabled={this.state.isLoading} />
                )}
              >
                {this.getWarningDialog()}
                <Modal.Footer className="dialog-footer">
                  <ButtonGroup className="button-group destructive">
                    <Button
                      variant="secondary"
                      className="button-component"
                      type="submit"
                      render={interceptFormClick(cancelOnSubmit)}
                    >
                      取消
                    </Button>
                    <Button
                      variant="primary"
                      className="button-component"
                      type="button"
                      onClick={confirmAction}
                    >
                      继续
                    </Button>
                  </ButtonGroup>
                </Modal.Footer>
              </Fieldset>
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
      <Modal.Body className="dialog-content">
        <div id="undo-warning-message" className="row-component undo-local-changes-warning">
          你有尚未提交的更改。撤销此提交可能会丢失部分更改。确定要继续吗？
        </div>
        <div className="row-component undo-warning-preference">
          <Checkbox
            className="checkbox-component"
            isSelected={!this.state.confirmUndoCommit}
            onChange={this.onConfirmUndoCommitChanged}
            onDoubleClick={event => event.stopPropagation()}
          >
            <Checkbox.Content>
              <Checkbox.Control>
                <Checkbox.Indicator />
              </Checkbox.Control>
              <Label>不再显示此提示</Label>
            </Checkbox.Content>
          </Checkbox>
        </div>
      </Modal.Body>
    )
  }

  private getMergeCommitWarningDialog() {
    if (this.props.isWorkingDirectoryClean) {
      return (
        <Modal.Body className="dialog-content">
          <p>{this.getMergeCommitUndoWarningText()}</p>
          <p>确定要继续吗？</p>
        </Modal.Body>
      )
    }
    return (
      <Modal.Body className="dialog-content">
        <p>你有尚未提交的更改。撤销此合并提交可能会丢失部分更改。</p>
        <p>{this.getMergeCommitUndoWarningText()}</p>
        <p>确定要继续吗？</p>
      </Modal.Body>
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

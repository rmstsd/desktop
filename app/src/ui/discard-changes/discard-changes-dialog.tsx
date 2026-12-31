import { Button, Checkbox, Flex, Form, Spin, Typography } from 'antd'
import { dialogStyles, formStyles } from '../lib/antd-theme'
import { ModalHost } from '../window/modal-host'

import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { cancelOnSubmit, confirmAction } from '../dialog/form-actions'
import * as React from 'react'

import { Repository } from '../../models/repository'
import { Dispatcher } from '../dispatcher'
import { WorkingDirectoryFileChange } from '../../models/status'

import { DialogPathList } from '../lib/dialog-path-list'

import { TrashNameLabel } from '../lib/context-menu'

interface IDiscardChangesProps {
  readonly repository: Repository
  readonly dispatcher: Dispatcher
  readonly files: ReadonlyArray<WorkingDirectoryFileChange>
  readonly confirmDiscardChanges: boolean
  /**
   * Determines whether to show the option
   * to ask for confirmation when discarding
   * changes
   */
  readonly discardingAllChanges: boolean
  readonly showDiscardChangesSetting: boolean
  readonly onDismissed: () => void
  readonly onConfirmDiscardChangesChanged: (optOut: boolean) => void
}

interface IDiscardChangesState {
  /**
   * Whether or not we're currently in the process of discarding
   * changes. This is used to display a loading state
   */
  readonly isDiscardingChanges: boolean

  readonly confirmDiscardChanges: boolean
}

/**
 * If we're discarding any more than this number, we won't bother listing them
 * all.
 */
const MaxFilesToList = 10

/** A component to confirm and then discard changes. */
export class DiscardChanges extends React.Component<
  IDiscardChangesProps,
  IDiscardChangesState
> {
  public constructor(props: IDiscardChangesProps) {
    super(props)

    this.state = {
      isDiscardingChanges: false,
      confirmDiscardChanges: this.props.confirmDiscardChanges,
    }
  }

  private getOkButtonLabel() {
    if (this.props.discardingAllChanges) {
      return '丢弃所有更改'
    }
    return '丢弃更改'
  }

  private getDialogTitle() {
    if (this.props.discardingAllChanges) {
      return '确认丢弃所有更改'
    }
    return '确认丢弃更改'
  }

  public render() {
    const isDiscardingChanges = this.state.isDiscardingChanges

    return (
      <ModalHost
        id="discard-changes"
        onDismissed={this.props.onDismissed}
        onSubmit={this.discard}
        dismissDisabled={isDiscardingChanges}
        role="alertdialog"
        ariaDescribedBy="discard-changes-confirmation-file-list discard-changes-confirmation-message"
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
                {this.getDialogTitle()}
              </Typography.Title>
              {isDiscardingChanges && <Spin size="small" />}
              {!isDiscardingChanges && (
                <Button
                  type="text"
                  size="small"
                  className="close"
                  onClick={dismiss}
                >
                  <span className="sr-only">关闭</span>
                  <Octicon symbol={closeIcon} />
                </Button>
              )}
            </Flex>
            <Form layout="vertical" onFinish={() => submit()} onReset={dismiss}>
              <fieldset
                disabled={isDiscardingChanges}
                style={formStyles.fieldset}
              >
                <Flex
                  className="dialog-content"
                  vertical
                  style={dialogStyles.body}
                >
                  {this.renderFileList()}
                  <p id="discard-changes-confirmation-message">
                    你可以从{TrashNameLabel}中还原文件，恢复这些更改。
                  </p>
                  {this.renderConfirmDiscardChanges()}
                </Flex>

                <Flex
                  className="dialog-footer button-group destructive"
                  style={dialogStyles.footer}
                >
                  <Button
                    htmlType="submit"
                    disabled={isDiscardingChanges}
                    onClickCapture={cancelOnSubmit}
                  >
                    取消
                  </Button>
                  <Button
                    type="primary"
                    disabled={isDiscardingChanges}
                    onClick={confirmAction}
                  >
                    {this.getOkButtonLabel()}
                  </Button>
                </Flex>
              </fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private renderConfirmDiscardChanges() {
    if (this.props.showDiscardChangesSetting) {
      return (
        <Checkbox
          className="checkbox-component"
          checked={!this.state.confirmDiscardChanges}
          onChange={event =>
            this.onConfirmDiscardChangesChanged(event.target.checked)
          }
        >
          不再显示此提示
        </Checkbox>
      )
    } else {
      // since we ignore the users option to not show
      // confirmation, we don't want to show a checkbox
      // that will have no effect
      return null
    }
  }

  private renderFileList() {
    if (this.props.files.length > MaxFilesToList) {
      return (
        <p id="discard-changes-confirmation-file-list">
          确定要丢弃这 {this.props.files.length} 个文件的所有更改吗？
        </p>
      )
    } else {
      return (
        <div
          className="discard-changes-confirmation"
          id="discard-changes-confirmation-file-list"
        >
          <p>确定要丢弃以下文件的所有更改吗？</p>
          <DialogPathList
            className="discard-changes-file-list"
            items={this.props.files}
          />
        </div>
      )
    }
  }

  private discard = async () => {
    this.setState({ isDiscardingChanges: true })

    await this.props.dispatcher.discardChanges(
      this.props.repository,
      this.props.files
    )

    this.props.onConfirmDiscardChangesChanged(this.state.confirmDiscardChanges)
    this.props.onDismissed()
  }

  private onConfirmDiscardChangesChanged = (checked: boolean) => {
    const value = !checked

    this.setState({ confirmDiscardChanges: value })
  }
}

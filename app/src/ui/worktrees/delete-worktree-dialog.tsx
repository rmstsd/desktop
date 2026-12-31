import { Button, Checkbox, Flex, Form, Spin, Typography } from 'antd'
import { dialogStyles, formStyles } from '../lib/antd-theme'
import { ModalHost } from '../window/modal-host'

import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { cancelOnSubmit, confirmAction } from '../dialog/form-actions'
import * as React from 'react'
import * as Path from 'path'

import { Repository } from '../../models/repository'
import { IDeleteWorktreeOptions } from '../../models/worktree'

interface IDeleteWorktreeDialogProps {
  readonly repository: Repository
  readonly worktreePath: string
  readonly options: IDeleteWorktreeOptions
  readonly askForConfirmationOnWorktreeRemoval: boolean
  readonly onDeleteWorktree: (
    repository: Repository,
    worktreePath: string,
    options?: IDeleteWorktreeOptions
  ) => Promise<void>
  readonly onConfirmWorktreeRemovalChanged: (value: boolean) => void
  readonly onDismissed: () => void
}

interface IDeleteWorktreeDialogState {
  readonly isDeleting: boolean
  readonly confirmWorktreeRemoval: boolean
}

export class DeleteWorktreeDialog extends React.Component<
  IDeleteWorktreeDialogProps,
  IDeleteWorktreeDialogState
> {
  public constructor(props: IDeleteWorktreeDialogProps) {
    super(props)

    this.state = {
      isDeleting: false,
      confirmWorktreeRemoval: props.askForConfirmationOnWorktreeRemoval,
    }
  }

  public render() {
    const isMissing = this.props.options.isMissing === true
    const name = Path.basename(this.props.worktreePath)

    const title = isMissing ? '移除缺失的工作树' : '删除工作树'

    return (
      <ModalHost
        id="delete-worktree"
        onDismissed={this.props.onDismissed}
        onSubmit={this.onSubmit}
        role="alertdialog"
        ariaDescribedBy="delete-worktree-confirmation"
        className="warning delete-worktree-dialog"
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
              {this.state.isDeleting && <Spin size="small" />}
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
                disabled={this.state.isDeleting}
                style={formStyles.fieldset}
              >
                <Flex
                  className="dialog-content"
                  vertical
                  style={dialogStyles.body}
                >
                  <p id="delete-worktree-confirmation">
                    {isMissing ? (
                      <>
                        工作树 <em>{name}</em>{' '}
                        的文件夹已不存在。要将它从此仓库移除吗？
                      </>
                    ) : (
                      <>
                        确定要删除工作树 <em>{name}</em> 吗？
                      </>
                    )}
                  </p>
                  {!isMissing && (
                    <Checkbox
                      className="checkbox-component"
                      checked={!this.state.confirmWorktreeRemoval}
                      onChange={event =>
                        this.onConfirmWorktreeRemovalChanged(
                          event.target.checked
                        )
                      }
                    >
                      不再显示此提示
                    </Checkbox>
                  )}
                </Flex>
                <Flex
                  className="dialog-footer button-group destructive"
                  style={dialogStyles.footer}
                >
                  <Button htmlType="submit" onClickCapture={cancelOnSubmit}>
                    取消
                  </Button>
                  <Button type="primary" onClick={confirmAction}>
                    {isMissing ? '移除' : '删除'}
                  </Button>
                </Flex>
              </fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private onConfirmWorktreeRemovalChanged = (checked: boolean) => {
    const value = !checked
    this.setState({ confirmWorktreeRemoval: value })
  }

  private onSubmit = async () => {
    this.setState({ isDeleting: true })

    this.props.onConfirmWorktreeRemovalChanged(
      this.state.confirmWorktreeRemoval
    )

    await this.props.onDeleteWorktree(
      this.props.repository,
      this.props.worktreePath,
      this.props.options
    )
    this.props.onDismissed()
  }
}

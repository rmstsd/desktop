import { Button, Flex, Form, Input, Spin, Typography } from 'antd'
import { dialogStyles, formStyles } from '../lib/antd-theme'
import { ModalHost } from '../window/modal-host'

import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { showEditMenu } from '../lib/edit-menu'

import * as React from 'react'
import * as Path from 'path'

import { Repository } from '../../models/repository'
import { Dispatcher } from '../dispatcher'

interface IRenameWorktreeDialogProps {
  readonly repository: Repository
  readonly worktreePath: string
  readonly dispatcher: Dispatcher
  readonly onDismissed: () => void
}

interface IRenameWorktreeDialogState {
  readonly newName: string
  readonly renaming: boolean
}

export class RenameWorktreeDialog extends React.Component<
  IRenameWorktreeDialogProps,
  IRenameWorktreeDialogState
> {
  public constructor(props: IRenameWorktreeDialogProps) {
    super(props)

    this.state = {
      newName: Path.basename(props.worktreePath),
      renaming: false,
    }
  }

  private onNameChanged = (newName: string) => {
    this.setState({ newName })
  }

  private onSubmit = async () => {
    const { worktreePath, repository, onDismissed } = this.props
    const { newName } = this.state
    const newPath = Path.join(Path.dirname(worktreePath), newName)

    this.setState({ renaming: true })

    const success = await this.props.dispatcher.moveWorktree(
      repository,
      worktreePath,
      newPath
    )

    this.setState({ renaming: false })

    if (success) {
      onDismissed()
    }
  }

  public render() {
    const currentName = Path.basename(this.props.worktreePath)
    const disabled =
      this.state.newName.length === 0 ||
      this.state.newName === currentName ||
      this.state.renaming

    return (
      <ModalHost
        className="rename-worktree-dialog"
        id="rename-worktree"
        onDismissed={this.props.onDismissed}
        onSubmit={this.onSubmit}
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Flex className="dialog-header" style={dialogStyles.header}>
              <Typography.Title
                id={headingId}
                level={4}
                style={dialogStyles.heading}
              >
                重命名工作树
              </Typography.Title>
              {this.state.renaming && <Spin size="small" />}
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
              <Flex
                className="dialog-content"
                vertical
                style={dialogStyles.body}
              >
                <Form.Item
                  layout="vertical"
                  label="工作树名称"
                  htmlFor="rename-worktree-dialog-name"
                  style={formStyles.item}
                >
                  <Input
                    spellCheck={false}
                    onContextMenu={showEditMenu}
                    value={this.state.newName}
                    onChange={event =>
                      this.onNameChanged(event.currentTarget.value)
                    }
                    id="rename-worktree-dialog-name"
                  />
                </Form.Item>
              </Flex>

              <Flex className="dialog-footer" style={dialogStyles.footer}>
                <Button htmlType="reset">取消</Button>
                <Button
                  type="primary"
                  htmlType="submit"
                  disabled={disabled}
                >{`重命名 ${currentName}`}</Button>
              </Flex>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }
}

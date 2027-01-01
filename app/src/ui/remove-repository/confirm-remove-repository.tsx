import { Alert, Button, Flex, Form, Spin, Typography } from 'antd'
import { formatPath } from '../../lib/path'
import { dialogStyles, formStyles } from '../lib/antd-theme'
import { ModalHost } from '../window/modal-host'

import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { cancelOnSubmit, confirmAction } from '../dialog/form-actions'
import * as React from 'react'

import { Repository } from '../../models/repository'

interface IConfirmRemoveRepositoryProps {
  /** The repository to be removed */
  readonly repository: Repository

  /** The action to execute when the user confirms */
  readonly onConfirmation: () => Promise<void>

  /** The action to execute when the user cancels */
  readonly onDismissed: () => void
}

interface IConfirmRemoveRepositoryState {
  readonly isRemovingRepository: boolean
}

export class ConfirmRemoveRepository extends React.Component<
  IConfirmRemoveRepositoryProps,
  IConfirmRemoveRepositoryState
> {
  public constructor(props: IConfirmRemoveRepositoryProps) {
    super(props)

    this.state = {
      isRemovingRepository: false,
    }
  }

  private onSubmit = async () => {
    this.setState({ isRemovingRepository: true })

    await this.props.onConfirmation()

    this.props.onDismissed()
  }

  public render() {
    const isRemovingRepository = this.state.isRemovingRepository
    const { repository } = this.props

    return (
      <ModalHost
        id="confirm-remove-repository"
        key="remove-repository-confirmation"
        onDismissed={this.props.onDismissed}
        onSubmit={this.onSubmit}
        dismissDisabled={isRemovingRepository}
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Flex className="dialog-header" style={dialogStyles.header}>
              <Typography.Title
                id={headingId}
                level={4}
                style={dialogStyles.heading}
              >
                从列表中移除仓库
              </Typography.Title>
              {isRemovingRepository && <Spin size="small" />}
              {!isRemovingRepository && (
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
                disabled={isRemovingRepository}
                style={formStyles.fieldset}
              >
                <Flex
                  className="dialog-content"
                  vertical
                  style={dialogStyles.body}
                >
                  <Flex vertical>
                    <Typography.Text>
                      确定要从 GitHub Desktop 的仓库列表中移除“
                      <strong>{repository.alias ?? repository.name}</strong>”吗？
                    </Typography.Text>
                    <Typography.Text type="secondary">
                      {formatPath(repository.path)}
                    </Typography.Text>
                  </Flex>
                  <Alert
                    type="info"
                    showIcon
                    title="不会删除或移动磁盘上的任何文件"
                    description="本地提交和未提交的更改都会保留，远程仓库不受影响。"
                  />
                </Flex>
                <Flex
                  className="dialog-footer button-group"
                  style={dialogStyles.footer}
                >
                  <Button htmlType="submit" onClickCapture={cancelOnSubmit}>
                    取消
                  </Button>
                  <Button type="primary" onClick={confirmAction}>
                    仅从列表中移除
                  </Button>
                </Flex>
              </fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }
}

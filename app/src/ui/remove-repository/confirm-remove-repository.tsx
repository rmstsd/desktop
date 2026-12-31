import { Button, Flex, Form, Spin, Typography } from 'antd'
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
  readonly onConfirmation: (
    repo: Repository,
    deleteRepoFromDisk: boolean
  ) => Promise<void>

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

    await this.props.onConfirmation(this.props.repository, false)

    this.props.onDismissed()
  }

  public render() {
    const isRemovingRepository = this.state.isRemovingRepository

    return (
      <ModalHost
        id="confirm-remove-repository"
        key="remove-repository-confirmation"
        onDismissed={this.props.onDismissed}
        onSubmit={this.onSubmit}
        dismissDisabled={isRemovingRepository}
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
                移除仓库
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
                  <p>
                    确定要从 GitHub Desktop 中移除仓库“
                    {this.props.repository.name}”吗？
                  </p>
                  <div className="description remove-repository-location">
                    <p>仓库的本地路径</p>
                    <p>
                      <em>{formatPath(this.props.repository.path)}</em>
                    </p>
                  </div>
                </Flex>
                <Flex
                  className="dialog-footer button-group destructive"
                  style={dialogStyles.footer}
                >
                  <Button htmlType="submit" onClickCapture={cancelOnSubmit}>
                    取消
                  </Button>
                  <Button type="primary" onClick={confirmAction}>
                    移除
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

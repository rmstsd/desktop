import { Button, Flex, Form, Typography } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'

import { ModalHost } from '../window/modal-host'

import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import {
  cancelOnSubmit,
  afterClick,
  confirmAction,
} from '../dialog/form-actions'
import * as React from 'react'

import { Repository } from '../../models/repository'
import { IRemote } from '../../models/remote'

import { forceUnwrap } from '../../lib/fatal-error'
import { UpstreamRemoteName } from '../../lib/stores'

interface IUpstreamAlreadyExistsProps {
  readonly repository: Repository
  readonly existingRemote: IRemote

  readonly onDismissed: () => void

  /** Called when the user chooses to update the existing remote. */
  readonly onUpdate: (repository: Repository) => void

  /** Called when the user chooses to ignore the warning. */
  readonly onIgnore: (repository: Repository) => void
}

/**
 * The dialog shown when a repository is a fork but its upstream remote doesn't
 * point to the parent repository.
 */
export class UpstreamAlreadyExists extends React.Component<IUpstreamAlreadyExistsProps> {
  public render() {
    const name = this.props.repository.name
    const gitHubRepository = forceUnwrap(
      'A repository must have a GitHub repository to add an upstream remote',
      this.props.repository.gitHubRepository
    )
    const parent = forceUnwrap(
      'A repository must have a parent repository to add an upstream remote',
      gitHubRepository.parent
    )
    const parentName = parent.fullName
    const existingURL = this.props.existingRemote.url
    const replacementURL = parent.cloneURL
    return (
      <ModalHost
        onDismissed={this.props.onDismissed}
        onSubmit={this.onUpdate}
        className="warning"
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Flex
              className="dialog-header"
              align="center"
              gap={token.marginXS}
              style={{
                padding: `${token.paddingSM}px ${token.paddingLG}px`,
                height: 'auto',
              }}
            >
              <Typography.Title
                id={headingId}
                level={5}
                style={{ margin: 0, flex: 1, minWidth: 0 }}
              >
                {'上游远程仓库已存在'}
              </Typography.Title>
              <Button
                type="text"
                size="small"
                className="close"
                onClick={dismiss}
                title="关闭"
              >
                <span className="sr-only">关闭</span>
                <Octicon symbol={closeIcon} />
              </Button>
            </Flex>
            <Form onFinish={() => submit()} onReset={dismiss} layout="vertical">
              <Flex
                className="existing-upstream-body"
                vertical={true}
                style={{ flex: '1 1 auto', minWidth: 0, minHeight: 0 }}
              >
                <Flex
                  className="dialog-content"
                  vertical={true}
                  gap={token.marginSM}
                  style={{
                    padding: token.paddingLG,
                    paddingTop: token.paddingXS,
                    minWidth: 0,
                    overflow: 'auto',
                  }}
                >
                  <p>
                    仓库 <Typography.Text code={true}>{name}</Typography.Text>{' '}
                    派生自{' '}
                    <Typography.Text code={true}>{parentName}</Typography.Text>
                    ，但它的{' '}
                    <Typography.Text code={true}>
                      {UpstreamRemoteName}
                    </Typography.Text>{' '}
                    远程地址指向了其他位置。
                  </p>
                  <ul>
                    <li>
                      当前地址：{' '}
                      <Typography.Text code={true}>
                        {existingURL}
                      </Typography.Text>
                    </li>
                    <li>
                      预期地址：{' '}
                      <Typography.Text code={true}>
                        {replacementURL}
                      </Typography.Text>
                    </li>
                  </ul>
                  <p>是否将远程地址更新为预期地址？</p>
                </Flex>
                <Flex
                  className="dialog-footer"
                  justify="end"
                  gap={token.marginXS}
                  wrap={true}
                  style={{
                    padding: `${token.paddingSM}px ${token.paddingLG}px`,
                    background: token.colorBgLayout,
                    borderTop: `${token.lineWidth}px solid ${token.colorBorderSecondary}`,
                  }}
                >
                  <Flex
                    className="existing-upstream-actions"
                    gap={token.marginXS}
                    justify="end"
                    wrap={true}
                  >
                    <Button
                      type="default"
                      htmlType="submit"
                      onClickCapture={afterClick(this.onIgnore, cancelOnSubmit)}
                    >
                      忽略
                    </Button>
                    <Button
                      type="primary"
                      htmlType="button"
                      onClick={confirmAction}
                    >
                      更新
                    </Button>
                  </Flex>
                </Flex>
              </Flex>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private onUpdate = () => {
    this.props.onUpdate(this.props.repository)
    this.props.onDismissed()
  }

  private onIgnore = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault()
    this.props.onIgnore(this.props.repository)
    this.props.onDismissed()
  }
}

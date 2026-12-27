import { Collapse, Flex, Typography, Button, Form, Spin } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'

import { ModalHost } from '../window/modal-host'

import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { openExternalLink } from '../lib/open-external-link'

import { cancelOnSubmit, confirmAction } from '../dialog/form-actions'
import * as React from 'react'

import { Dispatcher } from '../dispatcher'
import {
  RepositoryWithGitHubRepository,
  isRepositoryWithForkedGitHubRepository,
} from '../../models/repository'

import { sendNonFatalException } from '../../lib/helpers/non-fatal-exception'
import { Account } from '../../models/account'
import { API } from '../../lib/api'

import { PopupType } from '../../models/popup'
import { ForkLabel } from './fork-label'

interface ICreateForkDialogProps {
  readonly dispatcher: Dispatcher
  readonly repository: RepositoryWithGitHubRepository
  readonly account: Account
  readonly onDismissed: () => void
}

interface ICreateForkDialogState {
  readonly loading: boolean
  readonly error?: Error
}

/**
 * Dialog offering to create a fork of the given repository
 */
export class CreateForkDialog extends React.Component<
  ICreateForkDialogProps,
  ICreateForkDialogState
> {
  public constructor(props: ICreateForkDialogProps) {
    super(props)
    this.state = { loading: false }
  }
  /**
   *  Starts fork process on GitHub!
   */
  private onSubmit = async () => {
    this.setState({ loading: true })
    const { gitHubRepository } = this.props.repository
    const api = API.fromAccount(this.props.account)
    try {
      const fork = await api.forkRepository(
        gitHubRepository.owner.login,
        gitHubRepository.name
      )
      this.props.dispatcher.incrementMetric('forksCreated')
      const updatedRepository =
        await this.props.dispatcher.convertRepositoryToFork(
          this.props.repository,
          fork
        )
      this.setState({ loading: false })
      this.props.onDismissed()

      if (isRepositoryWithForkedGitHubRepository(updatedRepository)) {
        this.props.dispatcher.showPopup({
          type: PopupType.ChooseForkSettings,
          repository: updatedRepository,
        })
      }
    } catch (e) {
      log.error(`Fork creation through API failed (${e})`)
      sendNonFatalException('forkCreation', e)
      this.setState({ error: e, loading: false })
    }
  }

  public render() {
    return (
      <ModalHost
        id="create-fork"
        key={this.props.repository.name}
        onDismissed={this.props.onDismissed}
        onSubmit={this.state.error ? undefined : this.onSubmit}
        dismissDisabled={this.state.loading}
        className={this.state.error ? 'error' : 'normal'}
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
                {this.state.error ? (
                  <>
                    <ForkLabel />
                    失败
                  </>
                ) : (
                  <>
                    要<ForkLabel />
                    此仓库吗？
                  </>
                )}
              </Typography.Title>
              {this.state.loading && <Spin className="icon" size="small" />}
              {!this.state.loading && (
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
              )}
            </Flex>
            <Form onFinish={() => submit()} onReset={dismiss} layout="vertical">
              <Flex
                vertical={true}
                style={{ flex: '1 1 auto', minWidth: 0, minHeight: 0 }}
              >
                {this.state.error !== undefined
                  ? renderCreateForkDialogError(
                      this.props.repository,
                      this.props.account,
                      this.state.error
                    )
                  : renderCreateForkDialogContent(
                      this.props.repository,
                      this.props.account,
                      this.state.loading
                    )}
              </Flex>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }
}

/** Standard (non-error) message and buttons for `CreateForkDialog` */
function renderCreateForkDialogContent(
  repository: RepositoryWithGitHubRepository,
  account: Account,
  loading: boolean
) {
  return (
    <>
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
          你似乎没有 <strong>{repository.gitHubRepository.fullName}</strong>{' '}
          的写入权限。如果你认为自己应有此权限，请联系仓库管理员确认。
        </p>
        <p>
          继续操作将在你的账户下创建仓库{' '}
          <strong>
            {`${account.login}/${repository.gitHubRepository.name}`}
          </strong>
          。
        </p>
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
        <Flex gap={token.marginXS} justify="end" wrap={true}>
          <Button
            type="default"
            htmlType="submit"
            disabled={loading}
            onClickCapture={cancelOnSubmit}
          >
            取消
          </Button>
          <Button
            type="primary"
            htmlType="button"
            disabled={loading}
            onClick={confirmAction}
          >
            <ForkLabel />
          </Button>
        </Flex>
      </Flex>
    </>
  )
}

/** Error state message (and buttons) for `CreateForkDialog` */
function renderCreateForkDialogError(
  repository: RepositoryWithGitHubRepository,
  account: Account,
  error: Error
) {
  const suggestion =
    repository.gitHubRepository.htmlURL !== null ? (
      <>
        你可以尝试
        <Typography.Link
          href={repository.gitHubRepository.htmlURL}
          className="link-button-component"
          onClick={openExternalLink}
        >
          在 GitHub 上手动
          <ForkLabel />
        </Typography.Link>
        。
      </>
    ) : undefined
  return (
    <>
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
        <div>
          无法在你的账户下创建仓库{' '}
          <strong>
            {`${account.login}/${repository.gitHubRepository.name}`}
          </strong>
          。{suggestion}
        </div>
        <Collapse
          size="small"
          items={[
            {
              key: 'error',
              label: '错误详情',
              children: (
                <pre
                  style={{
                    margin: 0,
                    whiteSpace: 'pre-wrap',
                    overflowWrap: 'anywhere',
                  }}
                >
                  {error.message}
                </pre>
              ),
            },
          ]}
        />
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
        <Flex gap={token.marginXS} justify="end" wrap={true}>
          <Button type="primary" htmlType="submit">
            关闭
          </Button>
        </Flex>
      </Flex>
    </>
  )
}

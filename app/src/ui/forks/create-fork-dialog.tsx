import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'
import { Spinner } from '../lib/antd-ui/spinner'

import { Link } from '../lib/antd-ui/link'
import { openExternalLink } from '../lib/open-external-link'
import { Modal } from '../lib/antd-ui/modal'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button } from '../lib/antd-ui/button'
import {
  cancelOnSubmit,
  interceptFormClick,
  confirmAction,
} from '../dialog/form-actions'
import { Disclosure } from '../lib/antd-ui/disclosure'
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
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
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
              </Modal.Heading>
              {this.state.loading && <Spinner className="icon" size="sm" />}
              {!this.state.loading && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="close"
                  onPress={dismiss}
                >
                  <span className="sr-only">关闭</span>
                  <Octicon symbol={closeIcon} />
                </Button>
              )}
            </Modal.Header>
            <Form onSubmit={submit} onReset={dismiss}>
              <Fieldset>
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
              </Fieldset>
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
      <Modal.Body className="dialog-content">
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
      </Modal.Body>
      <Modal.Footer className="dialog-footer">
        <ButtonGroup className="button-group destructive">
          <Button
            variant="secondary"
            className="button-component"
            type="submit"
            isDisabled={loading}
            render={interceptFormClick(cancelOnSubmit)}
          >
            取消
          </Button>
          <Button
            variant="primary"
            className="button-component"
            type="button"
            isDisabled={loading}
            onClick={confirmAction}
          >
            <ForkLabel />
          </Button>
        </ButtonGroup>
      </Modal.Footer>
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
        <Link
          href={repository.gitHubRepository.htmlURL}
          className="link-button-component"
          onClick={openExternalLink}
        >
          在 GitHub 上手动
          <ForkLabel />
        </Link>
        。
      </>
    ) : undefined
  return (
    <>
      <Modal.Body className="dialog-content">
        <div>
          无法在你的账户下创建仓库{' '}
          <strong>
            {`${account.login}/${repository.gitHubRepository.name}`}
          </strong>
          。{suggestion}
        </div>
        <Disclosure>
          <Disclosure.Heading>
            <Disclosure.Trigger>
              错误详情
              <Disclosure.Indicator />
            </Disclosure.Trigger>
          </Disclosure.Heading>
          <Disclosure.Content>
            <pre className="error">{error.message}</pre>
          </Disclosure.Content>
        </Disclosure>
      </Modal.Body>
      <Modal.Footer className="dialog-footer">
        <ButtonGroup className="button-group">
          <Button variant="primary" className="button-component" type="submit">
            关闭
          </Button>
        </ButtonGroup>
      </Modal.Footer>
    </>
  )
}

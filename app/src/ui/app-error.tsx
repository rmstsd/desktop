import { Button, Flex, Form, Typography } from 'antd'
import { desktopToken as token } from './lib/antd-theme'

import { ModalHost } from './window/modal-host'

import classNames from 'classnames'
import { Octicon } from './octicons'
import { x as closeIcon } from './octicons/octicons.generated'

import { openExternalLink } from './lib/open-external-link'

import * as React from 'react'

import { dialogTransitionTimeout } from './app'
import { GitError, isAuthFailureError } from '../lib/git/core'
import { Popup, PopupType } from '../models/popup'

import { ErrorWithMetadata, getErrorCauses } from '../lib/error-with-metadata'
import { RetryActionType, RetryAction } from '../models/retry-actions'

import { GitError as DugiteError } from 'dugite'

import { getFileFromExceedsError } from '../lib/helpers/regex'
import { CopilotError, getCopilotErrorDisplayInfo } from '../lib/copilot-error'
import { Terminal } from './terminal'
import { coerceToString } from '../lib/git/coerce-to-string'

interface IAppErrorProps {
  /** The error to be displayed  */
  readonly error: Error
  /** Show retained nested failures only for an explicit details request. */
  readonly showCauses?: boolean

  /** Called to dismiss the dialog */
  readonly onDismissed: () => void
  readonly onShowPopup: (popupType: Popup) => void | undefined
  readonly onRetryAction: (retryAction: RetryAction) => void
}

interface IAppErrorState {
  /** The currently displayed error or null if no error is shown */
  readonly error: Error | null

  /**
   * Whether or not the dialog and its buttons are disabled.
   * This is used when the dialog is transitioning out of view.
   */
  readonly disabled: boolean
}

/**
 * A component which renders application-wide errors as dialogs. Only one error
 * is shown per dialog and if multiple errors are queued up they will be shown
 * in the order they were queued.
 */
export class AppError extends React.Component<IAppErrorProps, IAppErrorState> {
  private dialogContent: HTMLDivElement | null = null

  public constructor(props: IAppErrorProps) {
    super(props)
    this.state = {
      error: props.error,
      disabled: false,
    }
  }

  public componentWillReceiveProps(nextProps: IAppErrorProps) {
    const error = nextProps.error

    // We keep the currently shown error until it has disappeared
    // from the first spot in the application error queue.
    if (error !== this.state.error) {
      this.setState({ error, disabled: false })
    }
  }

  private showPreferencesDialog = () => {
    this.props.onDismissed()

    //This is a hacky solution to resolve multiple dialog windows
    //being open at the same time.
    window.setTimeout(() => {
      this.props.onShowPopup({ type: PopupType.Preferences })
    }, dialogTransitionTimeout.exit)
  }

  private onRetryAction = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault()
    this.props.onDismissed()

    const { error } = this.state

    if (error !== null && isErrorWithMetaData(error)) {
      const { retryAction } = error.metadata
      if (retryAction !== undefined) {
        this.props.onRetryAction(retryAction)
      }
    }
  }

  private renderErrorMessage(error: Error) {
    const e = getUnderlyingError(error)

    // If the error message is just the raw git output, display it in
    // fixed-width font
    if (isRawGitError(e)) {
      return <Terminal terminalOutput={e.message} rows={15} cols={80} />
    }

    if (
      isGitError(e) &&
      e.result.gitError === DugiteError.PushWithFileSizeExceedingLimit
    ) {
      const files = getFileFromExceedsError(coerceToString(e.result.stderr))
      return (
        <>
          <p>{error.message}</p>
          {files.length > 0 && (
            <>
              <p>超过大小限制的文件</p>
              <ul>
                {files.map(file => (
                  <li key={file}>{file}</li>
                ))}
              </ul>
            </>
          )}
          <p>
            请参阅{' '}
            <Typography.Link
              href="https://gh.io/lfs"
              className="link-button-component"
              onClick={openExternalLink}
            >
              https://gh.io/lfs
            </Typography.Link>{' '}
            ，了解如何在 GitHub 上管理大文件。
          </p>
        </>
      )
    }

    if (e instanceof CopilotError) {
      const displayInfo = getCopilotErrorDisplayInfo(e)
      if (displayInfo !== null) {
        const { actionText, actionURL, message, retryAfterMessage } =
          displayInfo

        return (
          <>
            <p>{message}</p>
            {retryAfterMessage !== undefined ? (
              <p>{retryAfterMessage}</p>
            ) : null}
            {actionText !== undefined && actionURL !== undefined ? (
              <p>
                <Typography.Link
                  href={actionURL}
                  className="link-button-component"
                  onClick={openExternalLink}
                >
                  {actionText}
                </Typography.Link>
              </p>
            ) : null}
          </>
        )
      }
    }

    return <p>{e.message}</p>
  }

  private getTitle(error: Error) {
    const underlyingError = getUnderlyingError(error)

    if (underlyingError instanceof CopilotError) {
      const displayInfo = getCopilotErrorDisplayInfo(underlyingError)
      if (displayInfo !== null) {
        return displayInfo.title
      }
    }

    switch (getDugiteError(error)) {
      case DugiteError.PushWithFileSizeExceedingLimit:
        return '文件超过大小限制'
    }

    switch (getRetryActionType(error)) {
      case RetryActionType.Clone:
        return '克隆失败'
      case RetryActionType.Push:
        return '推送失败'
    }

    if (isErrorWithMetaData(error)) {
      const { gitContext } = error.metadata
      switch (gitContext?.kind) {
        case 'create-repository':
          return '创建仓库失败'
        case 'commit':
          return '提交失败'
      }
    }

    return '发生错误'
  }

  private renderContentAfterErrorMessage(error: Error) {
    if (!isErrorWithMetaData(error)) {
      return undefined
    }

    const { retryAction } = error.metadata

    if (retryAction && retryAction.type === RetryActionType.Clone) {
      return (
        <p>
          是否重新克隆{' '}
          <Typography.Text code={true}>{retryAction.name}</Typography.Text>?
        </p>
      )
    }

    return undefined
  }

  private onDialogContentRef = (ref: HTMLDivElement | null) => {
    this.dialogContent = ref
  }

  private scrollToBottomOfGitErrorMessage() {
    if (this.dialogContent === null || this.state.error === null) {
      return
    }

    const e = getUnderlyingError(this.state.error)

    if (isRawGitError(e)) {
      this.dialogContent.scrollTop = this.dialogContent.scrollHeight
    }
  }

  public componentDidMount() {
    this.scrollToBottomOfGitErrorMessage()
  }

  public componentDidUpdate(
    prevProps: IAppErrorProps,
    prevState: IAppErrorState
  ) {
    if (prevState.error !== this.state.error) {
      this.scrollToBottomOfGitErrorMessage()
    }
  }

  private onCloseButtonClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault()
    this.props.onDismissed()
  }

  private renderFooter(error: Error) {
    const underlyingError = getUnderlyingError(error)
    if (isCloneError(error)) {
      return this.renderRetryCloneFooter()
    }

    if (isGitError(underlyingError)) {
      const { gitError } = underlyingError.result
      if (gitError !== null && isAuthFailureError(gitError)) {
        return this.renderOpenPreferencesFooter()
      }
    }

    if (getRetryActionType(error) === RetryActionType.Push) {
      return (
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
            className="push-error-actions"
            gap={token.marginXS}
            justify="end"
            wrap={true}
          >
            <Button
              type="default"
              htmlType="reset"
              onClickCapture={this.onCloseButtonClick}
            >
              关闭
            </Button>
            <Button
              type="primary"
              htmlType="submit"
              onClickCapture={this.onRetryAction}
            >
              重试推送
            </Button>
          </Flex>
        </Flex>
      )
    }

    return this.renderDefaultFooter()
  }

  private renderRetryCloneFooter() {
    return (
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
          className="clone-error-actions"
          gap={token.marginXS}
          justify="end"
          wrap={true}
        >
          <Button
            type="default"
            htmlType="reset"
            onClickCapture={this.onCloseButtonClick}
          >
            取消
          </Button>
          <Button
            type="primary"
            htmlType="submit"
            onClickCapture={this.onRetryAction}
          >
            {'重试克隆'}
          </Button>
        </Flex>
      </Flex>
    )
  }

  private renderOpenPreferencesFooter() {
    return (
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
          className="authentication-error-actions"
          gap={token.marginXS}
          justify="end"
          wrap={true}
        >
          <Button
            type="default"
            htmlType="reset"
            onClickCapture={this.showPreferencesDialog}
          >
            {'打开设置'}
          </Button>
          <Button
            type="primary"
            htmlType="submit"
            onClickCapture={this.onCloseButtonClick}
          >
            关闭
          </Button>
        </Flex>
      </Flex>
    )
  }

  private renderDefaultFooter() {
    return (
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
          className="app-error-actions"
          gap={token.marginXS}
          justify="end"
          wrap={true}
        >
          <Button
            type="primary"
            htmlType="submit"
            onClickCapture={this.onCloseButtonClick}
          >
            关闭
          </Button>
        </Flex>
      </Flex>
    )
  }

  public render() {
    const error = this.state.error

    if (!error) {
      return null
    }

    return (
      <ModalHost
        id="app-error"
        key="error"
        onDismissed={this.props.onDismissed}
        onSubmit={this.props.onDismissed}
        backdropDismissable={false}
        role="alertdialog"
        ariaDescribedBy="app-error-description"
        className={classNames(
          isRawGitError(this.state.error) ? 'raw-git-error' : undefined,
          'error'
        )}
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
                {this.getTitle(error)}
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
              <fieldset
                disabled={this.state.disabled}
                style={{
                  border: 0,
                  margin: 0,
                  padding: 0,
                  minWidth: 0,
                  minHeight: 0,
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <Flex
                  className="dialog-content"
                  ref={this.onDialogContentRef}
                  vertical={true}
                  gap={token.marginSM}
                  style={{
                    padding: token.paddingLG,
                    paddingTop: token.paddingXS,
                    minWidth: 0,
                    overflow: 'auto',
                  }}
                >
                  <div className="app-error-description" id="app-error-description">
                    {this.renderErrorMessage(error)}
                    {this.props.showCauses &&
                      getErrorCauses(error)
                        .filter(
                          (cause): cause is Error =>
                            cause instanceof Error &&
                            !(cause instanceof ErrorWithMetadata) &&
                            cause !== getUnderlyingError(error)
                        )
                        .map((cause, index) => (
                          <React.Fragment key={index}>
                            {this.renderErrorMessage(cause)}
                          </React.Fragment>
                        ))}
                    {this.renderContentAfterErrorMessage(error)}
                  </div>
                </Flex>
                {this.renderFooter(error)}
              </fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }
}

export function getUnderlyingError(error: Error): Error {
  const copilotError = getErrorCauses(error).find(
    (cause): cause is CopilotError => cause instanceof CopilotError
  )
  return (
    copilotError ?? (isErrorWithMetaData(error) ? error.underlyingError : error)
  )
}

export function isErrorWithMetaData(error: Error): error is ErrorWithMetadata {
  return error instanceof ErrorWithMetadata
}

export function isGitError(error: Error): error is GitError {
  return error instanceof GitError
}

export function isRawGitError(error: Error | null) {
  if (!error) {
    return false
  }
  const e = getUnderlyingError(error)
  return e instanceof GitError && e.isRawMessage
}

function isCloneError(error: Error) {
  if (!isErrorWithMetaData(error)) {
    return false
  }
  const { retryAction } = error.metadata
  return retryAction !== undefined && retryAction.type === RetryActionType.Clone
}

function getRetryActionType(error: Error) {
  if (!isErrorWithMetaData(error)) {
    return undefined
  }

  return error.metadata.retryAction?.type
}

function getDugiteError(error: Error) {
  const e = getUnderlyingError(error)
  return isGitError(e) ? e.result.gitError : undefined
}

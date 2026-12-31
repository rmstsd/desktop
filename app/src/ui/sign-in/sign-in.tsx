import { Alert, Button, Flex, Form, Input, Spin, Typography } from 'antd'
import { dialogStyles, formStyles } from '../lib/antd-theme'
import { ModalHost } from '../window/modal-host'

import { x as closeIcon } from '../octicons/octicons.generated'

import { showEditMenu } from '../lib/edit-menu'

import { Octicon } from '../octicons'
import * as React from 'react'
import { Dispatcher } from '../dispatcher'
import {
  SignInState,
  SignInStep,
  IEndpointEntryState,
  IAuthenticationState,
} from '../../lib/stores'
import { assertNever } from '../../lib/fatal-error'

import { PopupType } from '../../models/popup'
import { getHTMLURL } from '../../lib/api'
import {
  EnterpriseServerConfirmation,
  enterpriseServerConfirmationDescriptionId,
} from '../lib/enterprise-server-confirmation'

interface ISignInProps {
  readonly dispatcher: Dispatcher
  readonly signInState: SignInState | null
  readonly onDismissed: () => void
}

interface ISignInState {
  readonly endpoint: string
}

const SignInWithBrowserTitle = __DARWIN__ ? '使用浏览器登录' : '使用浏览器登录'

const DefaultTitle = '登录'

const browserSignInInfoContent = (
  <p>
    登录后，浏览器会自动返回 GitHub Desktop。如果浏览器询问是否允许启动 GitHub
    Desktop，请允许。
  </p>
)

export class SignIn extends React.Component<ISignInProps, ISignInState> {
  private readonly dialogRef = React.createRef<ModalHost>()

  public constructor(props: ISignInProps) {
    super(props)

    this.state = {
      endpoint: '',
    }
  }

  public componentDidUpdate(prevProps: ISignInProps) {
    // Whenever the sign in step changes we replace the dialog contents which
    // means we need to re-focus the first suitable child element as it's
    // essentially a "new" dialog we're showing only the dialog component itself
    // doesn't know that.
    if (prevProps.signInState !== null && this.props.signInState !== null) {
      if (prevProps.signInState.kind !== this.props.signInState.kind) {
        this.dialogRef.current?.focusFirstSuitableChild()
      }
    }
  }

  public componentWillReceiveProps(nextProps: ISignInProps) {
    if (
      this.props.signInState?.kind !== SignInStep.Success &&
      nextProps.signInState?.kind === SignInStep.Success
    ) {
      // The result callback may already have closed this and its parent dialog.
      this.props.dispatcher.closePopup(PopupType.SignIn)
    }
  }

  private onSubmit = () => {
    const state = this.props.signInState

    if (!state) {
      return
    }

    const stepKind = state.kind

    switch (state.kind) {
      case SignInStep.EndpointEntry:
        this.props.dispatcher.setSignInEndpoint(this.state.endpoint)
        break
      case SignInStep.Authentication:
        this.props.dispatcher.requestBrowserAuthentication()
        break
      case SignInStep.Success:
        break
      default:
        assertNever(state, `Unknown sign in step ${stepKind}`)
    }
  }

  private onEndpointChanged = (endpoint: string) => {
    this.setState({ endpoint })
  }

  private renderFooter(): React.JSX.Element | null {
    const state = this.props.signInState

    if (!state || state.kind === SignInStep.Success) {
      return null
    }

    let disableSubmit = false

    let primaryButtonText: string
    const stepKind = state.kind
    const continueWithBrowserLabel = __DARWIN__
      ? '使用浏览器继续'
      : '使用浏览器继续'

    switch (state.kind) {
      case SignInStep.EndpointEntry:
        disableSubmit = this.state.endpoint.length === 0
        primaryButtonText = '继续'
        break
      case SignInStep.Authentication:
        primaryButtonText = continueWithBrowserLabel
        break
      default:
        return assertNever(state, `Unknown sign in step ${stepKind}`)
    }

    return (
      <Flex className="dialog-footer" style={dialogStyles.footer}>
        <Button htmlType="reset">取消</Button>
        <Button
          type="primary"
          htmlType="submit"
          disabled={disableSubmit || state.loading}
        >
          {primaryButtonText}
        </Button>
      </Flex>
    )
  }

  private renderEndpointEntryStep(state: IEndpointEntryState) {
    return (
      <Flex className="dialog-content" vertical style={dialogStyles.body}>
        <div className="row-component enterprise-endpoint-field">
          <Form.Item
            layout="vertical"
            label="企业服务器地址"
            htmlFor="sign-in-endpoint"
            style={formStyles.item}
          >
            <Input
              placeholder="https://example.ghe.com"
              spellCheck={false}
              onContextMenu={showEditMenu}
              value={this.state.endpoint}
              onChange={event =>
                this.onEndpointChanged(event.currentTarget.value)
              }
              id="sign-in-endpoint"
            />
          </Form.Item>
        </div>
      </Flex>
    )
  }

  private renderAuthenticationStep(state: IAuthenticationState) {
    if (state.isUnrecognizedEnterpriseServer) {
      return (
        <Flex className="dialog-content" vertical style={dialogStyles.body}>
          <EnterpriseServerConfirmation endpoint={state.endpoint} />
          {browserSignInInfoContent}
        </Flex>
      )
    }

    return (
      <Flex className="dialog-content" vertical style={dialogStyles.body}>
        {state.expectedLogin !== undefined && (
          <p>
            请使用账户 <em>{state.expectedLogin}</em> 登录{' '}
            <em>{new URL(getHTMLURL(state.endpoint)).host}</em> 以继续。
          </p>
        )}
        {browserSignInInfoContent}
      </Flex>
    )
  }

  private renderStep(): React.JSX.Element | null {
    const state = this.props.signInState

    if (!state) {
      return null
    }

    const stepKind = state.kind

    switch (state.kind) {
      case SignInStep.EndpointEntry:
        return this.renderEndpointEntryStep(state)
      case SignInStep.Authentication:
        return this.renderAuthenticationStep(state)
      case SignInStep.Success:
        return null
      default:
        return assertNever(state, `Unknown sign in step ${stepKind}`)
    }
  }

  public render() {
    const state = this.props.signInState

    if (!state || state.kind === SignInStep.Success) {
      return null
    }

    const errors = state.error ? (
      <Alert type="error" showIcon description={state.error.message} />
    ) : null

    const title =
      state.kind === SignInStep.Authentication
        ? SignInWithBrowserTitle
        : DefaultTitle

    const confirmationDialogProps =
      state.kind === SignInStep.Authentication &&
      state.isUnrecognizedEnterpriseServer
        ? {
            role: 'alertdialog' as const,
            ariaDescribedBy: enterpriseServerConfirmationDescriptionId,
          }
        : {}

    return (
      <ModalHost
        id="sign-in"
        ref={this.dialogRef}
        onDismissed={this.onDismissed}
        onSubmit={this.onSubmit}
        {...confirmationDialogProps}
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
              {state.loading && <Spin size="small" />}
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
              {errors}
              {this.renderStep()}
              {this.renderFooter()}
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private onDismissed = () => {
    if (
      this.props.signInState === null ||
      this.props.signInState.kind === SignInStep.Success
    ) {
      return
    }
    this.props.dispatcher.resetSignInState()
    this.props.onDismissed()
  }
}

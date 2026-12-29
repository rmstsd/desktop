import { Chip } from '../lib/antd-ui/chip'
import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { x as closeIcon } from '../octicons/octicons.generated'
import { Spinner } from '../lib/antd-ui/spinner'

import { Label } from '../lib/antd-ui/label'
import { showEditMenu } from '../lib/edit-menu'
import { TextField } from '../lib/antd-ui/textfield'
import { Input } from '../lib/antd-ui/input'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button } from '../lib/antd-ui/button'
import { interceptFormClick } from '../dialog/form-actions'
import { Modal } from '../lib/antd-ui/modal'
import { Alert } from '../lib/antd-ui/alert'
import { stop as stopIcon } from '../octicons/octicons.generated'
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
      <Modal.Footer className="dialog-footer">
        <ButtonGroup className="button-group">
          <Button
            variant="secondary"
            className="button-component"
            type="reset"
            render={interceptFormClick(this.onDismissed)}
          >
            取消
          </Button>
          <Button
            variant="primary"
            className="button-component"
            type="submit"
            isDisabled={disableSubmit || state.loading}
          >
            {primaryButtonText}
          </Button>
        </ButtonGroup>
      </Modal.Footer>
    )
  }

  private renderEndpointEntryStep(state: IEndpointEntryState) {
    return (
      <Modal.Body className="dialog-content">
        <div className="row-component enterprise-endpoint-field">
          <TextField
            className="text-box-component"
            onChange={this.onEndpointChanged}
            value={this.state.endpoint}
          >
            <Label>企业服务器地址</Label>
            <Input
              placeholder="https://example.ghe.com"
              spellCheck={false}
              onContextMenu={showEditMenu}
            />
          </TextField>
        </div>
      </Modal.Body>
    )
  }

  private renderAuthenticationStep(state: IAuthenticationState) {
    if (state.isUnrecognizedEnterpriseServer) {
      return (
        <Modal.Body className="dialog-content">
          <EnterpriseServerConfirmation endpoint={state.endpoint} />
          {browserSignInInfoContent}
        </Modal.Body>
      )
    }

    return (
      <Modal.Body className="dialog-content">
        {state.expectedLogin !== undefined && (
          <p>
            请使用账户 <Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>{state.expectedLogin}</Chip> 登录{' '}
            <Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>{new URL(getHTMLURL(state.endpoint)).host}</Chip> 以继续。
          </p>
        )}
        {browserSignInInfoContent}
      </Modal.Body>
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
      <Alert
        status="danger"
        className="dialog-banner dialog-error"
        role="alert"
      >
        <Octicon symbol={stopIcon} />
        <Alert.Content>{state.error.message}</Alert.Content>
      </Alert>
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
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                {title}
              </Modal.Heading>
              {state.loading && <Spinner className="icon" size="sm" />}
              <Button
                variant="ghost"
                size="sm"
                className="close"
                onPress={dismiss}
              >
                <span className="sr-only">关闭</span>
                <Octicon symbol={closeIcon} />
              </Button>
            </Modal.Header>
            <Form onSubmit={submit} onReset={dismiss}>
              <Fieldset>
                {errors}
                {this.renderStep()}
                {this.renderFooter()}
              </Fieldset>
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

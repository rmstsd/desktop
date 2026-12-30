import { Button, Form } from 'antd'
import * as React from 'react'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'

/** Text to let the user know their browser will send them back to GH Desktop */
export const BrowserRedirectMessage =
  '登录后，浏览器会自动返回 GitHub Desktop。如果浏览器询问是否允许启动 GitHub Desktop，请选择允许。'

interface IAuthenticationFormProps {
  /**
   * A callback which is invoked if the user requests OAuth sign in using
   * their system configured browser.
   */
  readonly onBrowserSignInRequested: () => void

  /**
   * An array of additional buttons to render after the "Sign In" button.
   * (Usually, a 'cancel' button)
   */
  readonly additionalButtons?: ReadonlyArray<React.JSX.Element>
}

/** The GitHub authentication component. */
export class AuthenticationForm extends React.Component<IAuthenticationFormProps> {
  public render() {
    return (
      <Form
        className="form-component sign-in-form"
        layout="vertical"
        onFinish={this.props.onBrowserSignInRequested}
      >
        {BrowserRedirectMessage}
        <Button
          type="primary"
          className="button-component button-with-icon"
          htmlType="submit"
          autoFocus
        >
          使用浏览器登录
          <Octicon symbol={octicons.linkExternal} />
        </Button>
        {this.props.additionalButtons}
      </Form>
    )
  }
}

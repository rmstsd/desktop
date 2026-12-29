import { Button, Flex, Form, Spin, Typography } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import { ModalHost } from '../window/modal-host'

import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import * as React from 'react'

import { Dispatcher } from '../dispatcher'

import { RetryAction } from '../../models/retry-actions'
import { SignInResult } from '../../lib/stores'

const okButtonText = '在浏览器中继续'

interface ISAMLReauthRequiredDialogProps {
  readonly dispatcher: Dispatcher
  readonly organizationName: string
  readonly endpoint: string

  /** The action to retry if applicable. */
  readonly retryAction?: RetryAction

  readonly onDismissed: () => void
}
interface ISAMLReauthRequiredDialogState {
  readonly loading: boolean
}
/**
 * The dialog shown when a Git network operation is denied due to
 * the organization owning the repository having enforced SAML
 * SSO and the current session not being authorized.
 */
export class SAMLReauthRequiredDialog extends React.Component<
  ISAMLReauthRequiredDialogProps,
  ISAMLReauthRequiredDialogState
> {
  public constructor(props: ISAMLReauthRequiredDialogProps) {
    super(props)
    this.state = { loading: false }
  }

  public render() {
    return (
      <ModalHost
        onDismissed={this.props.onDismissed}
        onSubmit={this.onSignIn}
        className="error"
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
                {'需要重新授权'}
              </Typography.Title>
              {this.state.loading && <Spin className="icon" size="small" />}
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
                className="saml-reauth-dialog-body"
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
                    组织“{this.props.organizationName}”已启用或强制使用 SAML
                    单点登录。你需要重新登录，并授权 GitHub Desktop
                    访问该组织的仓库。
                  </p>
                  <p>是否在浏览器中授权 GitHub Desktop 访问此仓库？</p>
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
                    className="saml-reauth-actions"
                    gap={token.marginXS}
                    justify="end"
                    wrap={true}
                  >
                    <Button type="default" htmlType="reset">
                      取消
                    </Button>
                    <Button type="primary" htmlType="submit">
                      {okButtonText}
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

  private onSignIn = async () => {
    this.setState({ loading: true })
    const { dispatcher, endpoint } = this.props

    const result = await new Promise<SignInResult>(async resolve => {
      dispatcher.beginBrowserBasedSignIn(endpoint, resolve)
    })

    if (result.kind === 'success' && this.props.retryAction) {
      dispatcher.performRetry(this.props.retryAction)
    }

    this.props.onDismissed()
  }
}

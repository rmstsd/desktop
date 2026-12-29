import { Button, Flex, Form, Typography } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import { ModalHost } from '../window/modal-host'

import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { cancelOnSubmit, confirmAction } from '../dialog/form-actions'
import * as React from 'react'
import * as URL from 'url'

interface IUntrustedCertificateProps {
  /** The untrusted certificate. */
  readonly certificate: Electron.Certificate

  /** The URL which was being accessed. */
  readonly url: string

  /** The function to call when the user chooses to dismiss the dialog. */
  readonly onDismissed: () => void

  /**
   * The function to call when the user chooses to continue in the process of
   * trusting the certificate.
   */
  readonly onContinue: (certificate: Electron.Certificate) => void
}

/**
 * The dialog we display when an API request encounters an untrusted
 * certificate.
 *
 * An easy way to test this dialog is to attempt to sign in to GitHub
 * Enterprise using  one of the badssl.com domains, such
 * as https://self-signed.badssl.com/
 */
export class UntrustedCertificate extends React.Component<
  IUntrustedCertificateProps,
  {}
> {
  public render() {
    const host = URL.parse(this.props.url).hostname

    return (
      <ModalHost
        onDismissed={this.props.onDismissed}
        onSubmit={this.onContinue}
        className={__DARWIN__ ? 'warning' : 'error'}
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
                {'不受信任的服务器'}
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
                className="untrusted-certificate-body"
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
                    GitHub Desktop 无法验证服务器 {host}的身份。证书（
                    {this.props.certificate.subjectName}）无效或不受信任。{' '}
                    <strong>这可能意味着有人正在尝试窃取你的数据。</strong>
                  </p>
                  <p>在以下情况下，也可能出现此提示：</p>
                  <ul>
                    <li>正在使用 GitHub Enterprise 试用版。</li>
                    <li>GitHub Enterprise 实例使用了不常见的顶级域名。</li>
                  </ul>
                  <p>如果不确定该如何处理，请取消操作并联系系统管理员。</p>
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
                    className="untrusted-certificate-actions"
                    gap={token.marginXS}
                    justify="end"
                    wrap={true}
                  >
                    <Button
                      type="default"
                      htmlType="submit"
                      onClickCapture={cancelOnSubmit}
                    >
                      取消
                    </Button>
                    <Button
                      type="primary"
                      htmlType="button"
                      onClick={confirmAction}
                    >
                      {__DARWIN__ ? '查看证书' : '添加证书'}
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

  private onContinue = () => {
    this.props.onDismissed()
    this.props.onContinue(this.props.certificate)
  }
}

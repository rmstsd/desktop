import { Button, Flex, Typography } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import { openExternalLink } from '../lib/open-external-link'
import * as React from 'react'
import { WelcomeStep } from './welcome'

import { Dispatcher } from '../dispatcher'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'

import { BrowserRedirectMessage } from '../lib/authentication-form'
import { SamplesURL } from '../../lib/stats'

/**
 * The URL to the sign-up page on GitHub.com. Used in conjunction
 * with account actions in the app where the user might want to
 * consider signing up.
 */
export const CreateAccountURL = 'https://github.com/join?source=github-desktop'

interface IStartProps {
  readonly advance: (step: WelcomeStep) => void
  readonly dispatcher: Dispatcher
  readonly loadingBrowserAuth: boolean
}

/** The first step of the Welcome flow. */
export class Start extends React.Component<IStartProps, {}> {
  public render() {
    const { loadingBrowserAuth } = this.props
    return (
      <Flex
        className="welcome-start-step"
        vertical={true}
        gap={token.marginLG}
        style={{ maxWidth: '34em', marginInline: 'auto' }}
      >
        <Flex className="welcome-introduction" vertical={true} gap={token.marginSM}>
          <Typography.Title level={1} style={{ margin: 0 }}>
            欢迎使用 GitHub Desktop
          </Typography.Title>
          <Typography.Text
            type="secondary"
            style={{ fontSize: token.fontSizeLG }}
          >
            {loadingBrowserAuth
              ? BrowserRedirectMessage
              : '登录以访问 GitHub 上的仓库，也可以先在本机管理项目。'}
          </Typography.Text>
        </Flex>

        <Flex
          className="welcome-sign-in-actions"
          vertical={true}
          gap={token.marginSM}
        >
          <Button
            type="primary"
            size="large"
            autoFocus={true}
            loading={loadingBrowserAuth}
            icon={<Octicon symbol={octicons.markGithub} />}
            onClick={this.signInWithBrowser}
            style={{ margin: 0 }}
          >
            登录 GitHub.com
          </Button>
          {loadingBrowserAuth ? (
            <Button
              size="large"
              onClick={this.cancelBrowserAuth}
              style={{ margin: 0 }}
            >
              取消
            </Button>
          ) : (
            <Button
              size="large"
              icon={<Octicon symbol={octicons.organization} />}
              onClick={this.signInToEnterprise}
              style={{ margin: 0 }}
            >
              登录 GitHub Enterprise
            </Button>
          )}
          <Button type="text" onClick={this.skip} style={{ margin: 0 }}>
            跳过此步骤
            <Octicon symbol={octicons.arrowRight} />
          </Button>
        </Flex>
        <Typography.Text type="secondary">
          还没有 GitHub 账户？{' '}
          <Typography.Link href={CreateAccountURL} onClick={openExternalLink}>
            免费创建账户
          </Typography.Link>
        </Typography.Text>

        <Flex
          className="welcome-policy-links"
          vertical={true}
          gap={token.marginXS}
          style={{
            borderTop: `1px solid ${token.colorBorderSecondary}`,
            paddingTop: token.padding,
          }}
        >
          <Typography.Text type="secondary">
            创建账户即表示你同意{' '}
            <Typography.Link
              href="https://github.com/site/terms"
              onClick={openExternalLink}
            >
              服务条款
            </Typography.Link>
            。请参阅{' '}
            <Typography.Link
              href="https://github.com/site/privacy"
              onClick={openExternalLink}
            >
              GitHub 隐私声明
            </Typography.Link>
            。
          </Typography.Text>
          <Typography.Text type="secondary">
            GitHub Desktop 会发送使用情况统计，以改进产品。{' '}
            <Typography.Link href={SamplesURL} onClick={openExternalLink}>
              了解统计内容
            </Typography.Link>
          </Typography.Text>
        </Flex>
      </Flex>
    )
  }

  private signInWithBrowser = (event?: React.MouseEvent<HTMLButtonElement>) => {
    if (event) {
      event.preventDefault()
    }

    this.props.advance(WelcomeStep.SignInToDotComWithBrowser)
    this.props.dispatcher.requestBrowserAuthenticationToDotcom()
  }

  private cancelBrowserAuth = () => {
    this.props.advance(WelcomeStep.Start)
  }

  private signInToEnterprise = () => {
    this.props.advance(WelcomeStep.SignInToEnterprise)
  }

  private skip = () => {
    this.props.advance(WelcomeStep.ConfigureGit)
  }
}

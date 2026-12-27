import { Button } from '../lib/antd-ui/button'
import { Link } from '../lib/antd-ui/link'
import { openExternalLink } from '../lib/open-external-link'
import { Spinner } from '../lib/antd-ui/spinner'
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
    return (
      <section
        id="start"
        aria-label="欢迎使用 GitHub Desktop"
        aria-describedby="start-description"
      >
        <div className="start-content">
          <div className="welcome-eyebrow">
            <span className="welcome-brand-mark">
              <svg viewBox="0 0 18 18">
                <path
                  d="M5 3.5v11M5 6.5c0-1.7 1-2.5 2.6-2.5h4M5 11.5c0-1.7 1-2.5 2.6-2.5h3.8"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
                <circle cx="5" cy="3.5" r="1.5" fill="currentColor" />
                <circle cx="12" cy="4" r="1.5" fill="currentColor" />
                <circle cx="11.5" cy="9" r="1.5" fill="currentColor" />
                <circle cx="5" cy="14.5" r="1.5" fill="currentColor" />
              </svg>
            </span>
            <span>桌面端 Git 工作流</span>
          </div>
          <h1 className="welcome-title">
            欢迎使用 <span>GitHub Desktop</span>
          </h1>
          {!this.props.loadingBrowserAuth ? (
            <>
              <p id="start-description" className="welcome-text">
                管理仓库、跟踪更改并与团队协作。登录 GitHub 或 GitHub
                Enterprise，连接你的项目。
              </p>
            </>
          ) : (
            <p>{BrowserRedirectMessage}</p>
          )}

          <div className="welcome-main-buttons">
            <Button
              variant="primary"
              className="button-component button-with-icon"
              type="submit"
              autoFocus
              isDisabled={this.props.loadingBrowserAuth}
              render={props => (
                <button
                  {...props}
                  role="link"
                  onClickCapture={this.signInWithBrowser}
                />
              )}
            >
              {this.props.loadingBrowserAuth && (
                <Spinner size="sm" color="current" />
              )}
              登录 GitHub.com
              <Octicon symbol={octicons.linkExternal} />
            </Button>
            {this.props.loadingBrowserAuth ? (
              <Button
                variant="secondary"
                className="button-component"
                onClick={this.cancelBrowserAuth}
              >
                取消
              </Button>
            ) : (
              <Button
                variant="secondary"
                className="button-component"
                onClick={this.signInToEnterprise}
              >
                登录 GitHub Enterprise
              </Button>
            )}
          </div>
          <div className="skip-action-container">
            <p className="welcome-text">
              还没有 GitHub 账户？{' '}
              <Link
                href={CreateAccountURL}
                className="link-button-component create-account-link"
                onClick={openExternalLink}
              >
                免费创建账户。
              </Link>
            </p>
            <Button
              variant="ghost"
              className="link-button-component skip-button"
              onClick={this.skip}
            >
              跳过此步骤
            </Button>
          </div>
        </div>

        <div className="start-footer">
          <p>
            创建账户即表示你同意{' '}
            <Link
              href="https://github.com/site/terms"
              className="link-button-component"
              onClick={openExternalLink}
            >
              服务条款
            </Link>
            。如需了解 GitHub 如何保护隐私，请参阅{' '}
            <Link
              href="https://github.com/site/privacy"
              className="link-button-component"
              onClick={openExternalLink}
            >
              GitHub 隐私声明。
            </Link>
          </p>
          <p>
            GitHub Desktop 会发送使用情况统计，以改进产品并为功能决策提供参考。{' '}
            <Link
              href={SamplesURL}
              className="link-button-component"
              onClick={openExternalLink}
            >
              详细了解用户统计信息。
            </Link>
          </p>
        </div>
      </section>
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

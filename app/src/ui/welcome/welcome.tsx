import * as React from 'react'
import classNames from 'classnames'

import { Dispatcher } from '../dispatcher'
import { Account } from '../../models/account'
import { SignInState, SignInStep } from '../../lib/stores'
import { assertNever } from '../../lib/fatal-error'
import { Start } from './start'
import { SignInEnterprise } from './sign-in-enterprise'
import { ConfigureGit } from './configure-git'
import { UiView } from '../ui-view'
import { desktopToken as token } from '../lib/antd-theme'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'
import { getGlobalConfigValue } from '../../lib/git'

/** The steps along the Welcome flow. */
export enum WelcomeStep {
  Start = 'Start',
  SignInToDotComWithBrowser = 'SignInToDotComWithBrowser',
  SignInToEnterprise = 'SignInToEnterprise',
  ConfigureGit = 'ConfigureGit',
}

interface IWelcomeProps {
  readonly dispatcher: Dispatcher
  readonly accounts: ReadonlyArray<Account>
  readonly signInState: SignInState | null
}

interface IWelcomeState {
  readonly currentStep: WelcomeStep

  /**
   * Whether the welcome wizard is terminating. Used
   * in order to delay the actual dismissal of the view
   * such that the exit animations (defined in css) have
   * time to run to completion.
   */
  readonly exiting: boolean

  readonly globalUserName?: string
  readonly globalUserEmail?: string
}

/** The Welcome flow. */
export class Welcome extends React.Component<IWelcomeProps, IWelcomeState> {
  public constructor(props: IWelcomeProps) {
    super(props)

    this.state = {
      currentStep: WelcomeStep.Start,
      exiting: false,
    }
  }

  public componentWillReceiveProps(nextProps: IWelcomeProps) {
    this.advanceOnSuccessfulSignIn(nextProps)
  }

  public componentDidMount() {
    this.props.dispatcher.recordWelcomeWizardInitiated()
    this.refreshGlobalGitAuthorInfo()
  }

  public refreshGlobalGitAuthorInfo() {
    Promise.all([
      getGlobalConfigValue('user.name'),
      getGlobalConfigValue('user.email'),
    ])
      .then(([globalUserName, globalUserEmail]) => {
        this.setState({
          globalUserName: globalUserName ?? undefined,
          globalUserEmail: globalUserEmail ?? undefined,
        })
      })
      .catch(e => {
        log.error(`[Welcome] error while fetching global user config`, e)
      })
  }

  /**
   * Returns a value indicating whether or not the welcome flow is
   * currently in one of the sign in steps, i.e. either dotcom sign
   * in or enterprise sign in.
   */
  private get inSignInStep() {
    if (this.state.currentStep === WelcomeStep.SignInToDotComWithBrowser) {
      return true
    }

    if (this.state.currentStep === WelcomeStep.SignInToEnterprise) {
      return true
    }

    return false
  }

  /**
   * Checks to see whether or not we're currently in a sign in step
   * and whether the newly received props signal that the user has
   * signed in successfully. If both conditions hold true we move
   * the user to the configure git step.
   */
  private advanceOnSuccessfulSignIn(nextProps: IWelcomeProps) {
    // If we're not currently in a sign in flow we don't care about
    // new props
    if (!this.inSignInStep) {
      log.info(`[Welcome] no sign in step found. ignoring...`)
      return
    }

    // We need to currently have a sign in state _and_ receive a new
    // one in order to be able to make any sort of determination about
    // what's going on in the sign in flow.
    if (!this.props.signInState) {
      log.info(`[Welcome] current sign in state not found. ignoring...`)
      return
    }

    if (!nextProps.signInState) {
      log.info(`[Welcome] next sign in state not found. ignoring...`)
      return
    }

    // Only advance when the state first changes...
    if (this.props.signInState.kind === nextProps.signInState.kind) {
      log.info(
        `[Welcome] kind ${this.props.signInState.kind} is the same as ${nextProps.signInState.kind}. ignoring...`
      )
      return
    }

    // ...and changes to success
    if (nextProps.signInState.kind === SignInStep.Success) {
      this.advanceToStep(WelcomeStep.ConfigureGit)
      this.props.dispatcher.resetSignInState()
    }
  }

  private getComponentForCurrentStep() {
    const step = this.state.currentStep
    const signInState = this.props.signInState

    switch (step) {
      case WelcomeStep.Start:
      case WelcomeStep.SignInToDotComWithBrowser:
        const loadingBrowserAuth =
          step === WelcomeStep.SignInToDotComWithBrowser &&
          signInState !== null &&
          signInState.kind === SignInStep.Authentication &&
          signInState.loading

        return (
          <Start
            advance={this.advanceToStep}
            dispatcher={this.props.dispatcher}
            loadingBrowserAuth={loadingBrowserAuth}
          />
        )

      case WelcomeStep.SignInToEnterprise:
        return (
          <SignInEnterprise
            dispatcher={this.props.dispatcher}
            advance={this.advanceToStep}
            signInState={signInState}
          />
        )

      case WelcomeStep.ConfigureGit:
        return (
          <ConfigureGit
            advance={this.advanceToStep}
            accounts={this.props.accounts}
            done={this.done}
            globalUserName={this.state.globalUserName}
            globalUserEmail={this.state.globalUserEmail}
          />
        )

      default:
        return assertNever(step, `Unknown welcome step: ${step}`)
    }
  }

  private advanceToStep = (step: WelcomeStep) => {
    log.info(`[Welcome] advancing to step: ${step}`)
    if (step === WelcomeStep.SignInToEnterprise) {
      this.props.dispatcher.beginEnterpriseSignIn()
    }

    // Refresh the global user name and email if we're moving to the
    // ConfigureGit step. This is necessary because the user could theoretically
    // have changed their global git config while the welcome flow was open.
    if (step === WelcomeStep.ConfigureGit) {
      this.refreshGlobalGitAuthorInfo()
    }

    this.setState({ currentStep: step })
  }

  private done = () => {
    // Add a delay so that the exit animations (defined in css)
    // have time to run to completion.
    this.setState({ exiting: true }, () => {
      setTimeout(() => {
        this.props.dispatcher.endWelcomeFlow()
      }, 250)
    })
  }

  public render() {
    const className = classNames('welcome-view', {
      exiting: this.state.exiting,
    })
    return (
      <UiView id="welcome" className={className}>
        <div
          className="welcome-left welcome-steps"
          style={{
            flex: 1,
            alignItems: 'safe center',
            justifyContent: 'center',
            // Keep the scrolling content below the overlay window controls.
            marginBlockStart: token.controlHeightLG,
            height: `calc(100vh - ${token.controlHeightLG}px)`,
            paddingBlockStart: token.paddingSM,
            paddingBlockEnd: token.controlHeightLG + token.paddingSM,
          }}
        >
          <div className="welcome-content" style={{ maxWidth: '34em' }}>
            {this.getComponentForCurrentStep()}
          </div>
        </div>

        <div
          className="welcome-right welcome-graphic"
          style={{ background: token.colorBgLayout, padding: 0 }}
        >
          <WelcomeGraphic />
        </div>
      </UiView>
    )
  }
}

/** A branching commit graph drawn with the same icons as the workspace. */
function WelcomeGraphic() {
  const icons = [
    { x: 130, y: 154, symbol: octicons.repo, color: token.colorPrimary },
    { x: 454, y: 96, symbol: octicons.gitPullRequest, color: token.purple6 },
    { x: 490, y: 434, symbol: octicons.check, color: token.colorSuccess },
    { x: 166, y: 500, symbol: octicons.code, color: token.colorPrimary },
  ]
  return (
    <svg width="100%" viewBox="0 0 620 600" fill="none">
      <defs>
        <pattern
          id="graph-grid"
          width="24"
          height="24"
          patternUnits="userSpaceOnUse"
        >
          <circle
            cx="10"
            cy="12"
            r="1.7"
            fill={token.colorPrimaryBorder}
            opacity="0.6"
          />
        </pattern>
        <radialGradient id="graph-halo">
          <stop stopColor={token.colorPrimaryBgHover} />
          <stop offset="1" stopColor={token.colorBgLayout} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="310" cy="300" r="300" fill="url(#graph-halo)" />
      <circle cx="310" cy="300" r="252" fill="url(#graph-grid)" />
      <g strokeWidth="4" strokeLinecap="round">
        <path d="M-8 300h636" stroke={token.colorPrimary} />
        <path
          d="M-8 154h164c82 0 45 146 154 146s68 134 148 134h170"
          stroke={token.colorPrimaryBorder}
        />
        <path
          d="M310 300c0-34 18-49 55-49 89 0 89-32 89-93V96"
          stroke={token.purple5}
        />
        <path
          d="M166 500V447c0-58 20-90 79-90 46 0 65-23 65-57"
          stroke={token.colorPrimaryHover}
        />
        <g fill={token.colorBgContainer} stroke={token.colorPrimary}>
          <circle cx="75" cy="300" r="11" />
          <circle cx="200" cy="300" r="11" />
          <circle cx="535" cy="300" r="11" />
          <circle cx="454" cy="176" r="9" stroke={token.purple5} />
          <circle cx="173" cy="403" r="9" stroke={token.colorPrimaryHover} />
        </g>
      </g>
      {icons.map(({ x, y, symbol, color }) => (
        <g key={x} transform={`translate(${x} ${y})`} color={color}>
          <rect
            x="-32"
            y="-29"
            width="64"
            height="64"
            rx="19"
            fill={token.colorPrimaryBgHover}
          />
          <rect
            x="-32"
            y="-32"
            width="64"
            height="64"
            rx="19"
            fill={token.colorBgContainer}
            stroke={token.colorBorderSecondary}
          />
          <g transform="translate(-15 -15)">
            <Octicon symbol={symbol} height={30} />
          </g>
        </g>
      ))}
      <circle cx="310" cy="300" r="86" fill={token.colorPrimaryBg} />
      <circle
        cx="310"
        cy="300"
        r="74"
        fill={token.colorBgContainer}
        stroke={token.colorPrimaryBorder}
      />
      <g transform="translate(257 247)" color={token.colorText}>
        <Octicon symbol={octicons.markGithub} height={106} />
      </g>
    </svg>
  )
}

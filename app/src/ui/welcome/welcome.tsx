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
    const className = classNames({
      exiting: this.state.exiting,
    })
    return (
      <UiView id="welcome" className={className}>
        <div className="welcome-left">
          <div className="welcome-content">
            {this.getComponentForCurrentStep()}
          </div>
        </div>

        <div className="welcome-right">
          <svg className="welcome-illustration" viewBox="0 0 620 620">
            <defs>
              <linearGradient id="welcome-canvas" x1="0" x2="1" y1="0" y2="1">
                <stop offset="0" stopColor="#f5f9ff" />
                <stop offset="1" stopColor="#e8f1ff" />
              </linearGradient>
              <linearGradient id="welcome-card" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor="#ffffff" />
                <stop offset="1" stopColor="#fbfdff" />
              </linearGradient>
              <linearGradient id="welcome-branch" x1="0" x2="1" y1="1" y2="0">
                <stop offset="0" stopColor="#388bfd" />
                <stop offset="1" stopColor="#8250df" />
              </linearGradient>
              <pattern id="welcome-dots" width="22" height="22" patternUnits="userSpaceOnUse">
                <circle cx="2" cy="2" r="1.5" fill="#b7cdf2" />
              </pattern>
              <filter id="welcome-shadow" x="-20%" y="-20%" width="140%" height="150%">
                <feDropShadow dx="0" dy="14" stdDeviation="17" floodColor="#486b9f" floodOpacity="0.13" />
              </filter>
            </defs>
            <rect x="20" y="20" width="580" height="580" rx="40" fill="url(#welcome-canvas)" />
            <rect x="42" y="42" width="536" height="536" rx="30" fill="url(#welcome-dots)" opacity="0.68" />
            <circle cx="497" cy="121" r="72" fill="#dceaff" opacity="0.82" />
            <circle cx="115" cy="486" r="80" fill="#e2f0ff" opacity="0.9" />
            <path d="M108 329h408" fill="none" stroke="#9ab4dc" strokeWidth="5" strokeLinecap="round" />
            <path d="M231 329c0-70 47-106 104-106h57c56 0 93 47 93 106" fill="none" stroke="url(#welcome-branch)" strokeWidth="5" strokeLinecap="round" />
            <path d="M340 329c0 49 27 74 72 74h44" fill="none" stroke="#a9bedf" strokeWidth="5" strokeLinecap="round" />
            <circle cx="124" cy="329" r="12" fill="#fff" stroke="#0969e8" strokeWidth="5" />
            <circle cx="231" cy="329" r="10" fill="#fff" stroke="#8250df" strokeWidth="5" />
            <circle cx="392" cy="223" r="12" fill="#fff" stroke="#8250df" strokeWidth="5" />
            <circle cx="492" cy="329" r="12" fill="#0969e8" />
            <circle cx="456" cy="403" r="10" fill="#fff" stroke="#7da6dc" strokeWidth="5" />
            <g filter="url(#welcome-shadow)">
              <rect x="124" y="104" width="370" height="100" rx="18" fill="url(#welcome-card)" stroke="#dce5f1" />
              <rect x="147" y="127" width="48" height="48" rx="14" fill="#edf4ff" />
              <path d="M161 151h21M171.5 140.5v21" stroke="#0969e8" strokeWidth="3" strokeLinecap="round" />
              <circle cx="161" cy="151" r="3" fill="#0969e8" />
              <circle cx="182" cy="151" r="3" fill="#0969e8" />
              <text x="211" y="147" fill="#1f2937" fontSize="15" fontWeight="600">更清晰的项目脉络</text>
              <text x="211" y="169" fill="#718096" fontSize="11">分支、提交与代码，一处掌握</text>
              <rect x="424" y="137" width="48" height="25" rx="12.5" fill="#eaf4ff" />
              <text x="448" y="154" textAnchor="middle" fill="#0969e8" fontSize="10" fontWeight="600">main</text>
            </g>
            <g filter="url(#welcome-shadow)">
              <rect x="185" y="430" width="310" height="104" rx="18" fill="url(#welcome-card)" stroke="#dce5f1" />
              <circle cx="216" cy="465" r="14" fill="#e9f8f0" />
              <path d="m210 465 4 4 8-9" fill="none" stroke="#1a7f37" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              <text x="244" y="461" fill="#1f2937" fontSize="13" fontWeight="600">提交已同步</text>
              <text x="244" y="480" fill="#718096" fontSize="10">修复设置页面布局</text>
              <rect x="211" y="502" width="76" height="5" rx="2.5" fill="#dbe7f6" />
              <rect x="211" y="502" width="49" height="5" rx="2.5" fill="#0969e8" />
              <text x="468" y="506" textAnchor="end" fill="#718096" fontSize="10">2 分钟前</text>
            </g>
          </svg>
          <div className="welcome-illustration-caption">
            <span>代码协作，从容开始</span>
            <span>GitHub Desktop</span>
          </div>
        </div>
      </UiView>
    )
  }
}

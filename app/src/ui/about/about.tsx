import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Fieldset } from '../lib/antd-ui/fieldset'

import { Link } from '../lib/antd-ui/link'
import { openExternalLink } from '../lib/open-external-link'
import { Spinner } from '../lib/antd-ui/spinner'
import { Alert } from '../lib/antd-ui/alert'
import { stop as stopIcon } from '../octicons/octicons.generated'
import { Octicon } from '../octicons'
import { Modal } from '../lib/antd-ui/modal'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button as HeroButton } from '../lib/antd-ui/button'
import { ProgressBar } from '../lib/antd-ui/progress-bar'
import { Label } from '../lib/antd-ui/label'
import * as React from 'react'

import { IUpdateState, UpdateStatus } from '../lib/update-store'

import { RelativeTime } from '../relative-time'
import { assertNever } from '../../lib/fatal-error'
import { ReleaseNotesUri } from '../lib/releases'
import { encodePathAsUrl } from '../../lib/path'
import { isOSNoLongerSupportedByElectron } from '../../lib/get-os'
import { AriaLiveContainer } from '../accessibility/aria-live-container'
import { formatDate } from '../../lib/format-date'

const logoPath = __DARWIN__
  ? 'static/logo-64x64@2x.png'
  : 'static/windows-logo-64x64@2x.png'
const DesktopLogo = encodePathAsUrl(__dirname, logoPath)

interface IAboutProps {
  /**
   * Event triggered when the dialog is dismissed by the user in the
   * ways described in the Dialog component's dismissible prop.
   */
  readonly onDismissed: () => void

  /**
   * The name of the currently installed (and running) application
   */
  readonly applicationName: string

  /**
   * The currently installed (and running) version of the app.
   */
  readonly applicationVersion: string

  /**
   * The currently installed (and running) architecture of the app.
   */
  readonly applicationArchitecture: string

  /** A function to call to kick off a non-staggered update check. */
  readonly onCheckForNonStaggeredUpdates: () => void

  readonly onShowAcknowledgements: () => void

  /** A function to call when the user wants to see Terms and Conditions. */
  readonly onShowTermsAndConditions: () => void
  readonly onQuitAndInstall: () => void

  readonly updateState: IUpdateState

  /**
   * A flag to indicate whether the About dialog should ignore that
   * it's running in development mode. Used exclusively by the AboutTestDialog
   */
  readonly allowDevelopment?: boolean
}

interface IUpdateInfoProps {
  readonly message: string
  readonly richMessage?: React.JSX.Element
  readonly loading?: boolean
}

class UpdateInfo extends React.Component<IUpdateInfoProps> {
  public render() {
    return (
      <div className="update-status">
        <AriaLiveContainer message={this.props.message} />

        {this.props.loading && <Spinner size="sm" color="current" />}
        {this.props.richMessage ?? this.props.message}
      </div>
    )
  }
}

/**
 * A dialog that presents information about the
 * running application such as name and version.
 */
export class About extends React.Component<IAboutProps> {
  private get canCheckForUpdates() {
    return (
      __RELEASE_CHANNEL__ !== 'development' ||
      this.props.allowDevelopment === true
    )
  }

  private renderUpdateButton() {
    if (!this.canCheckForUpdates) {
      return null
    }

    const updateStatus = this.props.updateState.status

    switch (updateStatus) {
      case UpdateStatus.UpdateReady:
        return (
          <div className="row-component">
            <HeroButton
              variant="secondary"
              className="button-component"
              onClick={this.props.onQuitAndInstall}
            >
              退出并安装更新
            </HeroButton>
          </div>
        )
      case UpdateStatus.UpdateNotAvailable:
      case UpdateStatus.CheckingForUpdates:
      case UpdateStatus.UpdateAvailable:
      case UpdateStatus.UpdateNotChecked:
        const disabled =
          ![
            UpdateStatus.UpdateNotChecked,
            UpdateStatus.UpdateNotAvailable,
          ].includes(updateStatus) || isOSNoLongerSupportedByElectron()

        return (
          <div className="row-component">
            <HeroButton
              variant="secondary"
              className="button-component"
              isDisabled={disabled}
              onClick={this.props.onCheckForNonStaggeredUpdates}
            >
              检查更新
            </HeroButton>
          </div>
        )
      default:
        return assertNever(
          updateStatus,
          `Unknown update status ${updateStatus}`
        )
    }
  }

  private renderUpdateDetails() {
    if (__LINUX__) {
      return null
    }

    if (!this.canCheckForUpdates) {
      return <p>开发版不支持自动更新。请安装正式版后检查更新。</p>
    }

    const { status, lastSuccessfulCheck } = this.props.updateState

    switch (status) {
      case UpdateStatus.CheckingForUpdates:
        return <UpdateInfo message="正在检查更新…" loading />
      case UpdateStatus.UpdateAvailable:
        return (
          <UpdateInfo
            message="正在下载更新。"
            richMessage={
              <ProgressBar className="update-download-progress" isIndeterminate>
                <Label>正在下载更新</Label>
                <ProgressBar.Track className="update-download-progress-track">
                  <ProgressBar.Fill className="update-download-progress-bar" />
                </ProgressBar.Track>
              </ProgressBar>
            }
          />
        )
      case UpdateStatus.UpdateNotAvailable:
        if (!lastSuccessfulCheck) {
          return null
        }

        const richMessage = (
          <p>
            已是最新版本，上次检查于 <RelativeTime date={lastSuccessfulCheck} />
          </p>
        )

        const absoluteDate = formatDate(lastSuccessfulCheck)

        return (
          <UpdateInfo
            message={`已是最新版本，上次检查于 ${absoluteDate}`}
            richMessage={richMessage}
          />
        )
      case UpdateStatus.UpdateReady:
        return <UpdateInfo message="更新已下载，可以安装。" />
      case UpdateStatus.UpdateNotChecked:
        return null
      default:
        return assertNever(status, `Unknown update status ${status}`)
    }
  }

  private renderUpdateErrors() {
    if (__LINUX__) {
      return null
    }

    if (!this.canCheckForUpdates) {
      return null
    }

    if (isOSNoLongerSupportedByElectron()) {
      return (
        <Alert
          status="danger"
          className="dialog-banner dialog-error"
          role="alert"
        >
          <Octicon symbol={stopIcon} />
          <Alert.Content>
            当前操作系统不再受支持，已停用软件更新。
            <Link
              href="https://docs.github.com/en/desktop/installing-and-configuring-github-desktop/overview/supported-operating-systems"
              className="link-button-component"
              onClick={openExternalLink}
            >
              查看支持的操作系统
            </Link>
          </Alert.Content>
        </Alert>
      )
    }

    return null
  }

  private renderBetaLink() {
    if (__WIN32__ || __RELEASE_CHANNEL__ === 'beta') {
      return
    }

    return (
      <div>
        <p className="no-padding">Looking for the latest features?</p>
        <p className="no-padding">
          Check out the{' '}
          <Link
            href="https://desktop.github.com/beta"
            className="link-button-component"
            onClick={openExternalLink}
          >
            Beta Channel
          </Link>
        </p>
      </div>
    )
  }

  public render() {
    const name = this.props.applicationName
    const version = this.props.applicationVersion
    const releaseNotesLink = (
      <Link
        href={ReleaseNotesUri}
        className="link-button-component"
        onClick={openExternalLink}
      >
        更新日志
      </Link>
    )

    const versionText = __DEV__ ? `开发版 ${version}` : `版本 ${version}`
    const titleId = 'Dialog_about'

    return (
      <ModalHost
        id="about"
        titleId={titleId}
        onDismissed={this.props.onDismissed}
        onSubmit={this.props.onDismissed}
      >
        {({ dismiss, submit }) => (
          <>
            <Form onSubmit={submit} onReset={dismiss}>
              <Fieldset>
                {this.renderUpdateErrors()}
                <Modal.Body className="dialog-content">
                  <div className="row-component logo">
                    <img
                      src={DesktopLogo}
                      alt="GitHub Desktop"
                      width="64"
                      height="64"
                    />
                  </div>
                  <h1 id={titleId}>关于 {name}</h1>
                  <p className="no-padding">
                    <span className="selectable-text">
                      {versionText} ({this.props.applicationArchitecture})
                    </span>{' '}
                    ({releaseNotesLink})
                  </p>
                  {this.renderUpdateDetails()}
                  {this.renderUpdateButton()}
                  {this.renderBetaLink()}
                  <div className="terms-and-license-container">
                    <p className="no-padding terms-and-license">
                      <HeroButton
                        variant="ghost"
                        className="link-button-component"
                        onClick={this.props.onShowTermsAndConditions}
                      >
                        服务条款
                      </HeroButton>
                    </p>
                    <p className="no-padding terms-and-license">
                      <HeroButton
                        variant="ghost"
                        className="link-button-component"
                        onClick={this.props.onShowAcknowledgements}
                      >
                        许可证和开源声明
                      </HeroButton>
                    </p>
                  </div>
                </Modal.Body>
                <Modal.Footer className="dialog-footer">
                  <ButtonGroup className="button-group">
                    <HeroButton
                      variant="primary"
                      className="button-component"
                      type="submit"
                    >
                      关闭
                    </HeroButton>
                  </ButtonGroup>
                </Modal.Footer>
              </Fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }
}

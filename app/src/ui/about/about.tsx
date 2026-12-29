import {
  Alert,
  Flex,
  Typography,
  Button as HeroButton,
  Form,
  Progress,
  Spin,
} from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import { formatBytes } from '../lib/bytes'

import { ModalHost } from '../window/modal-host'

import { openExternalLink } from '../lib/open-external-link'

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
      <Flex
        className="about-update-status"
        align="center"
        justify="center"
        gap={token.marginXS}
        wrap={true}
      >
        <AriaLiveContainer message={this.props.message} />

        {this.props.loading && <Spin size="small" />}
        {this.props.richMessage ?? this.props.message}
      </Flex>
    )
  }
}

/** Squirrel can still be preparing the update after the last byte arrives. */
export function AboutDownloadProgress({
  progress,
}: {
  readonly progress: IUpdateState['downloadProgress']
}) {
  if (
    !progress ||
    !Number.isFinite(progress.totalBytes) ||
    progress.totalBytes <= 0 ||
    !Number.isFinite(progress.receivedBytes) ||
    progress.receivedBytes < 0
  ) {
    return <UpdateInfo message="正在下载更新…" loading={true} />
  }

  const { totalBytes } = progress
  const receivedBytes = Math.min(progress.receivedBytes, totalBytes)
  const percent = Math.floor((receivedBytes * 100) / totalBytes)
  const message =
    receivedBytes === totalBytes ? '下载完成，正在准备更新…' : '正在下载更新'
  return (
    <UpdateInfo
      message={message}
      richMessage={
        <Flex
          className="about-download-progress"
          vertical={true}
          gap={token.marginXXS}
          style={{ flex: 1, minWidth: 0 }}
        >
          <Flex
            className="about-download-details"
            align="center"
            justify="space-between"
            gap={token.marginXS}
            wrap={true}
          >
            <Typography.Text>{message}</Typography.Text>
            <Typography.Text type="secondary">
              {formatBytes(receivedBytes, 1)} / {formatBytes(totalBytes, 1)}
            </Typography.Text>
          </Flex>
          <Progress size="small" percent={percent} status="normal" />
        </Flex>
      }
    />
  )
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
          <div className="row-component about-install-update">
            <HeroButton type="default" onClick={this.props.onQuitAndInstall}>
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
          <div className="row-component about-check-updates">
            <HeroButton
              type="default"
              disabled={disabled}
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

    const { status, lastSuccessfulCheck, downloadProgress } =
      this.props.updateState

    switch (status) {
      case UpdateStatus.CheckingForUpdates:
        return <UpdateInfo message="正在检查更新…" loading />
      case UpdateStatus.UpdateAvailable:
        return <AboutDownloadProgress progress={downloadProgress} />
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
          type="error"
          showIcon={true}
          title={
            <>
              当前操作系统不再受支持，已停用软件更新。
              <Typography.Link
                href="https://docs.github.com/en/desktop/installing-and-configuring-github-desktop/overview/supported-operating-systems"
                className="link-button-component"
                onClick={openExternalLink}
              >
                查看支持的操作系统
              </Typography.Link>
            </>
          }
        />
      )
    }

    return null
  }

  private renderBetaLink() {
    if (__WIN32__ || __RELEASE_CHANNEL__ === 'beta') {
      return
    }

    return (
      <div className="about-beta-invitation">
        <p>想体验最新功能？</p>
        <p className="no-padding">
          试试{' '}
          <Typography.Link
            href="https://desktop.github.com/beta"
            className="link-button-component"
            onClick={openExternalLink}
          >
            测试版
          </Typography.Link>
        </p>
      </div>
    )
  }

  public render() {
    const name = this.props.applicationName
    const version = this.props.applicationVersion
    const releaseNotesLink = (
      <Typography.Link
        href={ReleaseNotesUri}
        className="link-button-component"
        onClick={openExternalLink}
      >
        更新日志
      </Typography.Link>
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
            <Form onFinish={() => submit()} onReset={dismiss} layout="vertical">
              <Flex
                className="about-dialog-body"
                vertical={true}
                style={{ flex: '1 1 auto', minWidth: 0, minHeight: 0 }}
              >
                {this.renderUpdateErrors()}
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
                  <Flex className="about-app-logo" justify="center">
                    <img
                      src={DesktopLogo}
                      alt="GitHub Desktop"
                      width="64"
                      height="64"
                    />
                  </Flex>
                  <Typography.Title
                    level={4}
                    id={titleId}
                    style={{ margin: 0, textAlign: 'center' }}
                  >
                    关于 {name}
                  </Typography.Title>
                  <Typography.Paragraph
                    style={{ margin: 0, textAlign: 'center' }}
                  >
                    <span className="selectable-text">
                      {versionText} ({this.props.applicationArchitecture})
                    </span>{' '}
                    ({releaseNotesLink})
                  </Typography.Paragraph>
                  {this.renderUpdateDetails()}
                  {this.renderUpdateButton()}
                  {this.renderBetaLink()}
                  <Flex
                    className="about-legal-links"
                    justify="center"
                    gap={token.marginXS}
                    wrap={true}
                  >
                    <HeroButton
                      type="link"
                      onClick={this.props.onShowTermsAndConditions}
                    >
                      服务条款
                    </HeroButton>
                    <HeroButton
                      type="link"
                      onClick={this.props.onShowAcknowledgements}
                    >
                      许可证和开源声明
                    </HeroButton>
                  </Flex>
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
                    className="about-dialog-actions"
                    gap={token.marginXS}
                    justify="end"
                    wrap={true}
                  >
                    <HeroButton type="primary" htmlType="submit">
                      关闭
                    </HeroButton>
                  </Flex>
                </Flex>
              </Flex>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }
}

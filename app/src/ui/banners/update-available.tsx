import { Button, Typography } from 'antd'
import { openExternalLink } from '../lib/open-external-link'
import * as React from 'react'
import { Dispatcher } from '../dispatcher/index'

import {
  UpdateStatus,
  lastShowCaseVersionSeen,
  updateStore,
} from '../lib/update-store'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'
import { PopupType } from '../../models/popup'
import { shell } from '../../lib/app-shell'

import { ReleaseSummary } from '../../models/release-notes'
import { Banner } from './banner'
import { ReleaseNotesUri } from '../lib/releases'

interface IUpdateAvailableProps {
  readonly dispatcher: Dispatcher
  readonly newReleases: ReadonlyArray<ReleaseSummary> | null
  readonly isX64ToARM64ImmediateAutoUpdate: boolean
  readonly isUpdateShowcaseVisible: boolean
  readonly onDismissed: () => void
  readonly prioritizeUpdate: boolean
  readonly prioritizeUpdateInfoUrl: string | undefined
}

/**
 * A component which tells the user an update is available and gives them the
 * option of moving into the future or being a luddite.
 */
export class UpdateAvailable extends React.Component<IUpdateAvailableProps> {
  public render() {
    return (
      <Banner
        id="update-available"
        className={this.props.prioritizeUpdate ? 'priority' : undefined}
        dismissable={!this.props.prioritizeUpdate}
        onDismissed={this.onDismissed}
      >
        {this.renderIcon()}
        {this.renderMessage()}
      </Banner>
    )
  }

  private onDismissed = () => {
    if (this.props.isUpdateShowcaseVisible) {
      return this.dismissUpdateShowCaseVisibility()
    }

    this.props.onDismissed()
  }

  private renderIcon() {
    if (this.props.isUpdateShowcaseVisible) {
      return null
    }

    if (this.props.prioritizeUpdate) {
      return <Octicon className="warning-icon" symbol={octicons.alert} />
    }

    return (
      <Octicon className="download-icon" symbol={octicons.desktopDownload} />
    )
  }

  private renderMessage = () => {
    if (this.props.isX64ToARM64ImmediateAutoUpdate) {
      return (
        <span>
          适用于 {__DARWIN__ ? 'Apple 芯片' : 'ARM64'} 的优化版 GitHub Desktop
          已就绪，将在下次启动时安装。
          <Button type="link" size="small" onClick={this.updateNow}>
            立即重启并安装
          </Button>
        </span>
      )
    }
    if (this.props.isUpdateShowcaseVisible) {
      const version = this.props.newReleases?.[0]?.latestVersion
      return (
        <span>
          GitHub Desktop{version ? ` ${version}` : ''} 已新增多项功能。
          <Button type="link" size="small" onClick={this.showReleaseNotes}>
            查看新增功能
          </Button>
          <Button
            type="link"
            size="small"
            onClick={this.dismissUpdateShowCaseVisibility}
          >
            关闭提示
          </Button>
        </span>
      )
    }
    if (this.props.prioritizeUpdate) {
      return (
        <span>
          当前版本缺少
          {this.props.prioritizeUpdateInfoUrl ? (
            <Typography.Link
              href={this.props.prioritizeUpdateInfoUrl}
              onClick={openExternalLink}
            >
              重要更新
            </Typography.Link>
          ) : (
            '重要更新'
          )}
          ，请尽快安装。
          <Button type="link" size="small" onClick={this.updateNow}>
            立即重启并安装
          </Button>
        </span>
      )
    }
    return (
      <span>
        GitHub Desktop 更新已就绪，将在下次启动时安装。
        <Button type="link" size="small" onClick={this.showReleaseNotes}>
          查看更新内容
        </Button>
        <Button type="link" size="small" onClick={this.updateNow}>
          立即重启并安装
        </Button>
      </span>
    )
  }

  private dismissUpdateShowCaseVisibility = () => {
    // Note: under that scenario that this is being dismissed due to clicking
    // what's new on a pending release and for some reason we don't have the
    // releases. We will end up showing the showcase banner after restart. This
    // shouldn't happen but even if it did it would just be a minor annoyance as
    // user would need to dismiss it again.
    const versionSeen =
      this.props.newReleases === null || this.props.newReleases.length === 0
        ? __APP_VERSION__
        : this.props.newReleases[0].latestVersion

    localStorage.setItem(lastShowCaseVersionSeen, versionSeen)
    this.props.dispatcher.setUpdateShowCaseVisibility(false)
  }

  private showReleaseNotes = () => {
    if (
      this.props.newReleases === null ||
      this.props.newReleases.length === 0
    ) {
      // if, for some reason we're not able to render the release notes we
      // should redirect the user to the website so we do _something_
      shell.openExternal(ReleaseNotesUri)
    } else {
      this.props.dispatcher.showPopup({
        type: PopupType.ReleaseNotes,
        newReleases: this.props.newReleases,
      })
    }

    this.dismissUpdateShowCaseVisibility()
  }

  private updateNow = () => {
    if (
      (__RELEASE_CHANNEL__ === 'development' ||
        __RELEASE_CHANNEL__ === 'test') &&
      updateStore.state.status !== UpdateStatus.UpdateReady
    ) {
      this.props.onDismissed()
      return // causes a crash.. if no update is available
    }

    updateStore.quitAndInstallUpdate()
  }
}

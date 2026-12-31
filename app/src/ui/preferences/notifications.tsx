import { Button, Checkbox, Flex, Typography } from 'antd'
import { dialogStyles } from '../lib/antd-theme'
import { openExternalLink } from '../lib/open-external-link'

import * as React from 'react'

import {
  getNotificationSettingsUrl,
  supportsNotifications,
  supportsNotificationsPermissionRequest,
} from 'desktop-notifications'
import {
  getNotificationsPermission,
  requestNotificationsPermission,
} from '../main-process-proxy'

interface INotificationPreferencesProps {
  readonly notificationsEnabled: boolean
  readonly onNotificationsEnabledChanged: (checked: boolean) => void
}

interface INotificationPreferencesState {
  readonly suggestGrantNotificationPermission: boolean
  readonly warnNotificationsDenied: boolean
  readonly suggestConfigureNotifications: boolean
}

export class Notifications extends React.Component<
  INotificationPreferencesProps,
  INotificationPreferencesState
> {
  public constructor(props: INotificationPreferencesProps) {
    super(props)

    this.state = {
      suggestGrantNotificationPermission: false,
      warnNotificationsDenied: false,
      suggestConfigureNotifications: false,
    }
  }

  public componentDidMount() {
    this.updateNotificationsState()
  }

  public render() {
    return (
      <Flex className="dialog-content" vertical style={dialogStyles.body}>
        <div className="advanced-section preferences-notification-settings">
          <h2>通知</h2>
          <Checkbox
            className="checkbox-component"
            checked={this.props.notificationsEnabled}
            onChange={event =>
              this.props.onNotificationsEnabledChanged(event.target.checked)
            }
          >
            启用通知
          </Checkbox>
          <p className="settings-description">
            在当前仓库发生重要事件时显示通知。{this.renderNotificationHint()}
          </p>
        </div>
      </Flex>
    )
  }

  private onGrantNotificationPermission = async () => {
    await requestNotificationsPermission()
    this.updateNotificationsState()
  }

  private async updateNotificationsState() {
    const notificationsPermission = await getNotificationsPermission()
    this.setState({
      suggestGrantNotificationPermission:
        supportsNotificationsPermissionRequest() &&
        notificationsPermission === 'default',
      warnNotificationsDenied: notificationsPermission === 'denied',
      suggestConfigureNotifications: notificationsPermission === 'granted',
    })
  }

  private renderNotificationHint() {
    // No need to bother the user if their environment doesn't support our
    // notifications or if they've been explicitly disabled.
    if (!supportsNotifications() || !this.props.notificationsEnabled) {
      return null
    }

    const {
      suggestGrantNotificationPermission,
      warnNotificationsDenied,
      suggestConfigureNotifications,
    } = this.state

    if (suggestGrantNotificationPermission) {
      return (
        <>
          要接收 GitHub Desktop 的通知，请先
          <Button
            type="text"
            className="link-button-component"
            onClick={this.onGrantNotificationPermission}
          >
            授予权限
          </Button>
          。
        </>
      )
    }

    const notificationSettingsURL = getNotificationSettingsUrl()

    if (notificationSettingsURL === null) {
      return null
    }

    if (warnNotificationsDenied) {
      return (
        <span className="setting-hint-warning preferences-notification-permission-warning">
          <span className="warning-icon">⚠️</span> GitHub Desktop
          无权发送通知。请在
          <Typography.Link
            href={notificationSettingsURL}
            onClick={openExternalLink}
          >
            通知设置
          </Typography.Link>
          中允许发送通知。
        </span>
      )
    }

    const verb = suggestConfigureNotifications ? '已正确配置' : '已启用'

    return (
      <>
        请在
        <Typography.Link
          href={notificationSettingsURL}
          onClick={openExternalLink}
        >
          通知设置
        </Typography.Link>
        中确认 GitHub Desktop 的通知{verb}。
      </>
    )
  }
}

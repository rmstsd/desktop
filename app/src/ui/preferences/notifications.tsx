import { Button } from '../lib/antd-ui/button'
import { Link } from '../lib/antd-ui/link'
import { openExternalLink } from '../lib/open-external-link'
import { Checkbox } from '../lib/antd-ui/checkbox'
import { Label } from '../lib/antd-ui/label'
import { Modal } from '../lib/antd-ui/modal'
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

  private onNotificationsEnabledChanged = (checked: boolean) => {
    this.props.onNotificationsEnabledChanged(checked)
  }

  public render() {
    return (
      <Modal.Body className="dialog-content">
        <div className="advanced-section preferences-notification-settings">
          <h2>通知</h2>
          <Checkbox
            className="checkbox-component"
            isSelected={this.props.notificationsEnabled}
            onChange={this.onNotificationsEnabledChanged}
            onDoubleClick={event => event.stopPropagation()}
          >
            <Checkbox.Content>
              <Checkbox.Control>
                <Checkbox.Indicator />
              </Checkbox.Control>
              <Label>启用通知</Label>
            </Checkbox.Content>
          </Checkbox>
          <p className="settings-description">
            在当前仓库发生重要事件时显示通知。{this.renderNotificationHint()}
          </p>
        </div>
      </Modal.Body>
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
          {' '}
          你需要{' '}
          <Button
            variant="ghost"
            className="link-button-component"
            onClick={this.onGrantNotificationPermission}
          >
            授予权限
          </Button>{' '}
          才能显示来自 GitHub Desktop 的通知。
        </>
      )
    }

    const notificationSettingsURL = getNotificationSettingsUrl()

    if (notificationSettingsURL === null) {
      return null
    }

    if (warnNotificationsDenied) {
      return (
        <div className="setting-hint-warning preferences-notification-permission-warning">
          <span className="warning-icon">⚠️</span> GitHub Desktop has no
          permission to display notifications. Please, enable them in the{' '}
          <Link
            href={notificationSettingsURL}
            className="link-button-component"
            onClick={openExternalLink}
          >
            通知设置
          </Link>
          .
        </div>
      )
    }

    const verb = suggestConfigureNotifications ? '已正确配置' : '已启用'

    return (
      <>
        {' '}
        请确认 GitHub Desktop 的通知{verb}，设置位置：{' '}
        <Link
          href={notificationSettingsURL}
          className="link-button-component"
          onClick={openExternalLink}
        >
          通知设置
        </Link>
        .
      </>
    )
  }
}

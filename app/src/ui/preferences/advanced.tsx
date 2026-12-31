import { Checkbox, Flex, Typography } from 'antd'
import { dialogStyles } from '../lib/antd-theme'
import { openExternalLink } from '../lib/open-external-link'

import { controlAttributes } from '../lib/aria-types'

import * as React from 'react'

import { SamplesURL } from '../../lib/stats'
import { isWindowsOpenSSHAvailable } from '../../lib/ssh/ssh'

interface IAdvancedPreferencesProps {
  readonly useWindowsOpenSSH: boolean
  readonly optOutOfUsageTracking: boolean
  readonly useExternalCredentialHelper: boolean
  readonly repositoryIndicatorsEnabled: boolean
  readonly onUseWindowsOpenSSHChanged: (checked: boolean) => void
  readonly onOptOutofReportingChanged: (checked: boolean) => void
  readonly onUseExternalCredentialHelperChanged: (checked: boolean) => void
  readonly onRepositoryIndicatorsEnabledChanged: (enabled: boolean) => void
}

interface IAdvancedPreferencesState {
  readonly optOutOfUsageTracking: boolean
  readonly canUseWindowsSSH: boolean
  readonly useExternalCredentialHelper: boolean
}

export class Advanced extends React.Component<
  IAdvancedPreferencesProps,
  IAdvancedPreferencesState
> {
  public constructor(props: IAdvancedPreferencesProps) {
    super(props)

    this.state = {
      optOutOfUsageTracking: this.props.optOutOfUsageTracking,
      canUseWindowsSSH: false,
      useExternalCredentialHelper: this.props.useExternalCredentialHelper,
    }
  }

  public componentDidMount() {
    this.checkSSHAvailability()
  }

  private async checkSSHAvailability() {
    this.setState({ canUseWindowsSSH: await isWindowsOpenSSHAvailable() })
  }

  private onReportingOptOutChanged = (checked: boolean) => {
    const value = !checked

    this.setState({ optOutOfUsageTracking: value })
    this.props.onOptOutofReportingChanged(value)
  }

  private onUseExternalCredentialHelperChanged = (value: boolean) => {
    this.setState({ useExternalCredentialHelper: value })
    this.props.onUseExternalCredentialHelperChanged(value)
  }

  private reportDesktopUsageLabel() {
    return (
      <span>
        通过提交
        <Typography.Link href={SamplesURL} onClick={openExternalLink}>
          使用情况统计
        </Typography.Link>
        来帮助改进 GitHub Desktop
      </span>
    )
  }

  public render() {
    return (
      <Flex className="dialog-content" vertical style={dialogStyles.body}>
        <div className="advanced-section preferences-background-updates">
          <h2>后台更新</h2>
          <Checkbox
            className="checkbox-component"
            checked={this.props.repositoryIndicatorsEnabled}
            {...controlAttributes({
              describedby: 'periodic-fetch-description',
            })}
            onChange={event =>
              this.props.onRepositoryIndicatorsEnabledChanged(
                event.target.checked
              )
            }
          >
            在仓库列表中显示状态图标
          </Checkbox>
          <div
            id="periodic-fetch-description"
            className="settings-description preferences-periodic-fetch-hint"
          >
            <p>
              这些图标用于指示仓库是否有本地或远程更改。要显示图标，应用需要定期获取当前未选中的仓库。
            </p>
            <p>
              关闭此选项不会停止定期获取当前选中的仓库，但仓库较多时可能提升应用整体性能。
            </p>
          </div>
        </div>
        <div className="advanced-section preferences-usage-reporting">
          <h2>使用情况</h2>
          <Checkbox
            className="checkbox-component"
            checked={!this.state.optOutOfUsageTracking}
            onChange={event =>
              this.onReportingOptOutChanged(event.target.checked)
            }
          >
            {this.reportDesktopUsageLabel()}
          </Checkbox>
        </div>
        <h2>网络和凭据</h2>
        {this.renderSSHSettings()}
        <div className="advanced-section preferences-credential-helper">
          <Checkbox
            className="checkbox-component"
            checked={this.state.useExternalCredentialHelper}
            {...controlAttributes({
              describedby: 'use-external-credential-helper-description',
            })}
            onChange={event =>
              this.onUseExternalCredentialHelperChanged(event.target.checked)
            }
          >
            使用 Git Credential Manager
          </Checkbox>
          <div
            id="use-external-credential-helper-description"
            className="settings-description preferences-credential-helper-hint"
          >
            <p>
              在 GitHub.com 之外访问私有仓库时使用{' '}
              <Typography.Link
                href="https://gh.io/gcm"
                onClick={openExternalLink}
              >
                Git Credential Manager{' '}
              </Typography.Link>{' '}
              。此功能仍处于实验阶段，之后可能会有变化。
            </p>
          </div>
        </div>
      </Flex>
    )
  }

  private renderSSHSettings() {
    if (!this.state.canUseWindowsSSH) {
      return null
    }

    return (
      <div className="advanced-section preferences-windows-openssh">
        <Checkbox
          className="checkbox-component"
          checked={this.props.useWindowsOpenSSH}
          onChange={event =>
            this.props.onUseWindowsOpenSSHChanged(event.target.checked)
          }
        >
          使用系统 OpenSSH（推荐）
        </Checkbox>
      </div>
    )
  }
}

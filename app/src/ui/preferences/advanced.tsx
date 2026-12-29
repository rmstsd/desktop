import { Link } from '../lib/antd-ui/link'
import { openExternalLink } from '../lib/open-external-link'
import { Checkbox } from '../lib/antd-ui/checkbox'
import { Label } from '../lib/antd-ui/label'
import { controlAttributes } from '../lib/aria-types'
import { Modal } from '../lib/antd-ui/modal'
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

  private onRepositoryIndicatorsEnabledChanged = (checked: boolean) => {
    this.props.onRepositoryIndicatorsEnabledChanged(checked)
  }

  private onUseWindowsOpenSSHChanged = (checked: boolean) => {
    this.props.onUseWindowsOpenSSHChanged(checked)
  }

  private reportDesktopUsageLabel() {
    return (
      <span>
        通过提交
        <Link
          href={SamplesURL}
          className="link-button-component"
          onClick={openExternalLink}
        >
          使用情况统计
        </Link>
        来帮助改进 GitHub Desktop
      </span>
    )
  }

  public render() {
    return (
      <Modal.Body className="dialog-content">
        <div className="advanced-section preferences-background-updates">
          <h2>后台更新</h2>
          <Checkbox
            className="checkbox-component"
            isSelected={this.props.repositoryIndicatorsEnabled}
            onChange={this.onRepositoryIndicatorsEnabledChanged}
            onDoubleClick={event => event.stopPropagation()}
            {...controlAttributes({
              describedby: 'periodic-fetch-description',
            })}
          >
            <Checkbox.Content>
              <Checkbox.Control>
                <Checkbox.Indicator />
              </Checkbox.Control>
              <Label>在仓库列表中显示状态图标</Label>
            </Checkbox.Content>
          </Checkbox>
          <div id="periodic-fetch-description" className="settings-description preferences-periodic-fetch-hint">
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
            isSelected={!this.state.optOutOfUsageTracking}
            onChange={this.onReportingOptOutChanged}
            onDoubleClick={event => event.stopPropagation()}
          >
            <Checkbox.Content>
              <Checkbox.Control>
                <Checkbox.Indicator />
              </Checkbox.Control>
              <Label>{this.reportDesktopUsageLabel()}</Label>
            </Checkbox.Content>
          </Checkbox>
        </div>
        <h2>网络和凭据</h2>
        {this.renderSSHSettings()}
        <div className="advanced-section preferences-credential-helper">
          <Checkbox
            className="checkbox-component"
            isSelected={this.state.useExternalCredentialHelper}
            onChange={this.onUseExternalCredentialHelperChanged}
            onDoubleClick={event => event.stopPropagation()}
            {...controlAttributes({
              describedby: 'use-external-credential-helper-description',
            })}
          >
            <Checkbox.Content>
              <Checkbox.Control>
                <Checkbox.Indicator />
              </Checkbox.Control>
              <Label>使用 Git Credential Manager</Label>
            </Checkbox.Content>
          </Checkbox>
          <div
            id="use-external-credential-helper-description"
            className="settings-description preferences-credential-helper-hint"
          >
            <p>
              在 GitHub.com 之外访问私有仓库时使用{' '}
              <Link
                href="https://gh.io/gcm"
                className="link-button-component"
                onClick={openExternalLink}
              >
                Git Credential Manager{' '}
              </Link>{' '}
              。此功能仍处于实验阶段，之后可能会有变化。
            </p>
          </div>
        </div>
      </Modal.Body>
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
          isSelected={this.props.useWindowsOpenSSH}
          onChange={this.onUseWindowsOpenSSHChanged}
          onDoubleClick={event => event.stopPropagation()}
        >
          <Checkbox.Content>
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Label>使用系统 OpenSSH（推荐）</Label>
          </Checkbox.Content>
        </Checkbox>
      </div>
    )
  }
}

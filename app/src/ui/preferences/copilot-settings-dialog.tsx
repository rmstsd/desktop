import { Button, Flex, Form, Typography } from 'antd'
import { dialogStyles } from '../lib/antd-theme'
import { ModalHost } from '../window/modal-host'

import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import * as React from 'react'
import type { Model } from '../../lib/copilot/types'
import type { IBYOKProvider } from '../../lib/copilot/byok'
import type {
  CopilotFeature,
  CopilotModelSelections,
  CopilotQuotaSnapshots,
} from '../../lib/stores/copilot-store'
import type { Account } from '../../models/account'

import { CopilotUserSettings } from './copilot-user-settings'

interface ICopilotSettingsDialogProps {
  readonly account: Account
  readonly selectedCopilotModels: CopilotModelSelections
  readonly copilotModels: ReadonlyArray<Model> | null
  readonly copilotQuotaSnapshots: CopilotQuotaSnapshots | null
  readonly byokProviders: ReadonlyArray<IBYOKProvider>
  readonly showBYOKSettings: boolean
  readonly alwaysUseCopilotForConflictResolution: boolean
  readonly onSelectedCopilotModelChanged: (
    account: Account,
    feature: CopilotFeature,
    model: string | null
  ) => void
  readonly onAlwaysUseCopilotForConflictResolutionChanged: (
    checked: boolean
  ) => void
  readonly onConfigureCustomProviders: () => void
  readonly onDismissed: () => void
}

export class CopilotSettingsDialog extends React.Component<ICopilotSettingsDialogProps> {
  public render() {
    return (
      <ModalHost
        id="copilot-settings-dialog"
        onDismissed={this.props.onDismissed}
        onSubmit={this.props.onDismissed}
        className="copilot-settings-dialog"
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Flex className="dialog-header" style={dialogStyles.header}>
              <Typography.Title
                id={headingId}
                level={4}
                style={dialogStyles.heading}
              >
                Copilot 设置
              </Typography.Title>
              <Button
                type="text"
                size="small"
                className="close"
                onClick={dismiss}
              >
                <span className="sr-only">关闭</span>
                <Octicon symbol={closeIcon} />
              </Button>
            </Flex>
            <Form layout="vertical" onFinish={() => submit()} onReset={dismiss}>
              <Flex
                className="dialog-content copilot-tab"
                vertical
                style={dialogStyles.body}
              >
                <CopilotUserSettings
                  account={this.props.account}
                  selectedCopilotModels={this.props.selectedCopilotModels}
                  copilotModels={this.props.copilotModels}
                  copilotQuotaSnapshots={this.props.copilotQuotaSnapshots}
                  byokProviders={this.props.byokProviders}
                  showBYOKSettings={this.props.showBYOKSettings}
                  alwaysUseCopilotForConflictResolution={
                    this.props.alwaysUseCopilotForConflictResolution
                  }
                  onSelectedCopilotModelChanged={
                    this.props.onSelectedCopilotModelChanged
                  }
                  onAlwaysUseCopilotForConflictResolutionChanged={
                    this.props.onAlwaysUseCopilotForConflictResolutionChanged
                  }
                  onConfigureCustomProviders={
                    this.props.onConfigureCustomProviders
                  }
                />
              </Flex>
              <Flex className="dialog-footer" style={dialogStyles.footer}>
                <Button type="primary" htmlType="submit">
                  完成
                </Button>
              </Flex>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }
}

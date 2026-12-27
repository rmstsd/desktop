import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { Modal } from '../lib/antd-ui/modal'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button } from '../lib/antd-ui/button'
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
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                {__DARWIN__ ? 'Copilot Settings' : 'Copilot settings'}
              </Modal.Heading>
              <Button
                variant="ghost"
                size="sm"
                className="close"
                onPress={dismiss}
              >
                <span className="sr-only">关闭</span>
                <Octicon symbol={closeIcon} />
              </Button>
            </Modal.Header>
            <Form onSubmit={submit} onReset={dismiss}>
              <Fieldset>
                <Modal.Body className="dialog-content copilot-tab">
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
                </Modal.Body>
                <Modal.Footer className="dialog-footer">
                  <ButtonGroup className="button-group">
                    <Button
                      variant="primary"
                      className="button-component"
                      type="submit"
                    >
                      Done
                    </Button>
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

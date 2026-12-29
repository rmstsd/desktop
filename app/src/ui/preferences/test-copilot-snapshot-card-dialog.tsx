import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { showEditMenu } from '../lib/edit-menu'
import { TextField } from '../lib/antd-ui/textfield'
import { Input } from '../lib/antd-ui/input'
import { Checkbox } from '../lib/antd-ui/checkbox'
import { Label } from '../lib/antd-ui/label'
import { Modal } from '../lib/antd-ui/modal'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button as HeroButton } from '../lib/antd-ui/button'
import { Fieldset } from '../lib/antd-ui/fieldset'
import * as React from 'react'
import { Account } from '../../models/account'
import type {
  CopilotQuotaSnapshots,
  ICopilotQuotaSnapshot,
} from '../../lib/stores/copilot-store'

import { SnapshotCard } from './snapshot-card'

interface ITestCopilotSnapshotCardDialogProps {
  readonly accounts: ReadonlyArray<Account>
  readonly onDismissed: () => void
}

type SnapshotKey =
  | 'chat'
  | 'completions'
  | 'premium_interactions'
  | 'session'
  | 'weekly'

interface ISnapshotDefinition {
  readonly key: SnapshotKey
  readonly label: string
}

const snapshotDefinitions: ReadonlyArray<ISnapshotDefinition> = [
  { key: 'chat', label: 'Chat messages' },
  { key: 'completions', label: 'Code completions' },
  { key: 'premium_interactions', label: 'Premium requests / AI credits' },
  { key: 'session', label: 'Session limits' },
  { key: 'weekly', label: 'Weekly limits' },
]

interface IEditableSnapshot {
  readonly enabled: boolean
  readonly tokenBasedBilling: boolean
  readonly isUnlimitedEntitlement: boolean
  readonly entitlementRequests: string
  readonly usedRequests: string
  readonly usageAllowedWithExhaustedQuota: boolean
  readonly remainingPercentage: string
  readonly overage: string
  readonly overageAllowedWithExhaustedQuota: boolean
  readonly resetDate: string
}

interface IEditableSnapshots {
  readonly chat: IEditableSnapshot
  readonly completions: IEditableSnapshot
  readonly premium_interactions: IEditableSnapshot
  readonly session: IEditableSnapshot
  readonly weekly: IEditableSnapshot
}

interface ITestCopilotSnapshotCardDialogState {
  readonly login: string
  readonly name: string
  readonly endpoint: string
  readonly avatarURL: string
  readonly snapshots: IEditableSnapshots
}

function defaultSnapshot(
  overrides: Partial<IEditableSnapshot> = {}
): IEditableSnapshot {
  return {
    enabled: true,
    tokenBasedBilling: false,
    isUnlimitedEntitlement: false,
    entitlementRequests: '100',
    usedRequests: '25',
    usageAllowedWithExhaustedQuota: false,
    remainingPercentage: '75',
    overage: '0',
    overageAllowedWithExhaustedQuota: false,
    resetDate: '',
    ...overrides,
  }
}

function getDefaultSnapshots(): IEditableSnapshots {
  return {
    chat: defaultSnapshot(),
    completions: defaultSnapshot({ enabled: false }),
    premium_interactions: defaultSnapshot({
      entitlementRequests: '300',
      usedRequests: '90',
      remainingPercentage: '70',
    }),
    session: defaultSnapshot({
      enabled: false,
      entitlementRequests: '0',
      usedRequests: '0',
      remainingPercentage: '100',
    }),
    weekly: defaultSnapshot({
      enabled: false,
      entitlementRequests: '0',
      usedRequests: '0',
      remainingPercentage: '100',
    }),
  }
}

function parseNumber(value: string, fallback: number): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function getResetDate(value: string): string | undefined {
  const trimmedValue = value.trim()
  return trimmedValue.length > 0 ? trimmedValue : undefined
}

function getSnapshot(snapshot: IEditableSnapshot): ICopilotQuotaSnapshot {
  return {
    tokenBasedBilling: snapshot.tokenBasedBilling,
    isUnlimitedEntitlement: snapshot.isUnlimitedEntitlement,
    entitlementRequests: parseNumber(snapshot.entitlementRequests, 0),
    usedRequests: parseNumber(snapshot.usedRequests, 0),
    usageAllowedWithExhaustedQuota: snapshot.usageAllowedWithExhaustedQuota,
    remainingPercentage: parseNumber(snapshot.remainingPercentage, 100),
    overage: parseNumber(snapshot.overage, 0),
    overageAllowedWithExhaustedQuota: snapshot.overageAllowedWithExhaustedQuota,
    resetDate: getResetDate(snapshot.resetDate),
  }
}

function getInitialAccount(
  accounts: ReadonlyArray<Account>
): Pick<
  ITestCopilotSnapshotCardDialogState,
  'login' | 'name' | 'endpoint' | 'avatarURL'
> {
  const account = accounts.find(a => a.login.trim().length > 0)

  return {
    login: account?.login ?? 'mona',
    name: account?.name ?? 'Mona Lisa',
    endpoint: account?.endpoint ?? 'https://api.github.com',
    avatarURL:
      account?.avatarURL ?? 'https://avatars.githubusercontent.com/u/1',
  }
}

export class TestCopilotSnapshotCardDialog extends React.Component<
  ITestCopilotSnapshotCardDialogProps,
  ITestCopilotSnapshotCardDialogState
> {
  public constructor(props: ITestCopilotSnapshotCardDialogProps) {
    super(props)
    const account = getInitialAccount(props.accounts)

    this.state = {
      ...account,
      snapshots: getDefaultSnapshots(),
    }
  }

  public render() {
    return (
      <ModalHost
        className="test-copilot-snapshot-dialog"
        id="test-copilot-snapshot-card"
        onDismissed={this.props.onDismissed}
        onSubmit={this.props.onDismissed}
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                Test Copilot Snapshot Card
              </Modal.Heading>
              <HeroButton
                variant="ghost"
                size="sm"
                className="close"
                onPress={dismiss}
              >
                <span className="sr-only">关闭</span>
                <Octicon symbol={closeIcon} />
              </HeroButton>
            </Modal.Header>
            <Form onSubmit={submit} onReset={dismiss}>
              <Fieldset>
                <Modal.Body className="dialog-content">
                  <div className="test-copilot-snapshot-card-preview">
                    <SnapshotCard
                      account={this.getAccount()}
                      snapshots={this.getSnapshots()}
                    />
                  </div>
                  <div className="test-copilot-snapshot-card-controls">
                    {this.renderAccountControls()}
                    {snapshotDefinitions.map(snapshot =>
                      this.renderSnapshotControls(snapshot)
                    )}
                  </div>
                </Modal.Body>
                <Modal.Footer className="dialog-footer">
                  <div className="test-copilot-snapshot-card-footer-buttons">
                    <HeroButton
                      variant="secondary"
                      className="button-component"
                      type="button"
                      onClick={this.onUseTokenBasedBillingPreset}
                    >
                      AI credits preset
                    </HeroButton>
                    <HeroButton
                      variant="secondary"
                      className="button-component"
                      type="button"
                      onClick={this.onUseRateLimitPreset}
                    >
                      Rate limit preset
                    </HeroButton>
                  </div>
                  <ButtonGroup className="button-group">
                    <HeroButton
                      variant="secondary"
                      className="button-component"
                      type="reset"
                    >
                      取消
                    </HeroButton>
                    <HeroButton
                      variant="primary"
                      className="button-component"
                      type="submit"
                    >
                      Done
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

  private getAccount(): Account {
    return new Account(
      this.state.login.trim() || 'mona',
      this.state.endpoint.trim() || 'https://api.github.com',
      'fake-token',
      [],
      this.state.avatarURL.trim(),
      1,
      this.state.name.trim(),
      'free',
      'https://copilot-proxy.githubusercontent.com',
      true,
      [],
      'COPILOT_INDIVIDUAL'
    )
  }

  private getSnapshots(): CopilotQuotaSnapshots {
    const snapshots = new Map<string, ICopilotQuotaSnapshot>()

    for (const definition of snapshotDefinitions) {
      const snapshot = this.state.snapshots[definition.key]
      if (snapshot.enabled) {
        snapshots.set(definition.key, getSnapshot(snapshot))
      }
    }

    return snapshots
  }

  private renderAccountControls(): React.JSX.Element {
    return (
      <Fieldset className="test-copilot-snapshot-card-fieldset">
        <Fieldset.Legend>Fake account</Fieldset.Legend>
        <div className="test-copilot-snapshot-card-grid">
          <TextField
            className="text-box-component"
            onChange={this.onLoginChanged}
            autoFocus
            value={this.state.login}
          >
            <Label>Login</Label>
            <Input spellCheck={false} onContextMenu={showEditMenu} />
          </TextField>
          <TextField
            className="text-box-component"
            onChange={this.onNameChanged}
            value={this.state.name}
          >
            <Label>Name</Label>
            <Input spellCheck={false} onContextMenu={showEditMenu} />
          </TextField>
          <TextField
            className="text-box-component"
            onChange={this.onEndpointChanged}
            value={this.state.endpoint}
          >
            <Label>Endpoint</Label>
            <Input spellCheck={false} onContextMenu={showEditMenu} />
          </TextField>
          <TextField
            className="text-box-component"
            onChange={this.onAvatarURLChanged}
            value={this.state.avatarURL}
          >
            <Label>Avatar URL</Label>
            <Input spellCheck={false} onContextMenu={showEditMenu} />
          </TextField>
        </div>
      </Fieldset>
    )
  }

  private renderSnapshotControls(
    definition: ISnapshotDefinition
  ): React.JSX.Element {
    const snapshot = this.state.snapshots[definition.key]

    return (
      <Fieldset
        className="test-copilot-snapshot-card-fieldset"
        key={definition.key}
      >
        <Fieldset.Legend>{definition.label}</Fieldset.Legend>
        <div className="row-component test-copilot-snapshot-card-checkbox-row">
          <Checkbox
            className="checkbox-component"
            isSelected={snapshot.enabled}
            onChange={this.onSnapshotEnabledChanged(definition.key)}
            onDoubleClick={event => event.stopPropagation()}
          >
            <Checkbox.Content>
              <Checkbox.Control>
                <Checkbox.Indicator />
              </Checkbox.Control>
              <Label>Enabled</Label>
            </Checkbox.Content>
          </Checkbox>
          <Checkbox
            className="checkbox-component"
            isSelected={snapshot.tokenBasedBilling}
            onChange={this.onSnapshotTokenBasedBillingChanged(definition.key)}
            onDoubleClick={event => event.stopPropagation()}
          >
            <Checkbox.Content>
              <Checkbox.Control>
                <Checkbox.Indicator />
              </Checkbox.Control>
              <Label>Token-based billing</Label>
            </Checkbox.Content>
          </Checkbox>
          <Checkbox
            className="checkbox-component"
            isSelected={snapshot.isUnlimitedEntitlement}
            onChange={this.onSnapshotUnlimitedChanged(definition.key)}
            onDoubleClick={event => event.stopPropagation()}
          >
            <Checkbox.Content>
              <Checkbox.Control>
                <Checkbox.Indicator />
              </Checkbox.Control>
              <Label>Unlimited</Label>
            </Checkbox.Content>
          </Checkbox>
        </div>
        <div className="test-copilot-snapshot-card-grid">
          <TextField
            className="text-box-component"
            onChange={this.onSnapshotEntitlementRequestsChanged(definition.key)}
            value={snapshot.entitlementRequests}
          >
            <Label>Entitlement requests</Label>
            <Input spellCheck={false} onContextMenu={showEditMenu} />
          </TextField>
          <TextField
            className="text-box-component"
            onChange={this.onSnapshotUsedRequestsChanged(definition.key)}
            value={snapshot.usedRequests}
          >
            <Label>Used requests</Label>
            <Input spellCheck={false} onContextMenu={showEditMenu} />
          </TextField>
          <TextField
            className="text-box-component"
            onChange={this.onSnapshotRemainingPercentageChanged(definition.key)}
            value={snapshot.remainingPercentage}
          >
            <Label>Remaining percentage</Label>
            <Input spellCheck={false} onContextMenu={showEditMenu} />
          </TextField>
          <TextField
            className="text-box-component"
            onChange={this.onSnapshotOverageChanged(definition.key)}
            value={snapshot.overage}
          >
            <Label>Overage</Label>
            <Input spellCheck={false} onContextMenu={showEditMenu} />
          </TextField>
          <TextField
            className="text-box-component"
            onChange={this.onSnapshotResetDateChanged(definition.key)}
            value={snapshot.resetDate}
          >
            <Label>Reset date</Label>
            <Input
              placeholder="2026-07-10T12:00:00Z"
              spellCheck={false}
              onContextMenu={showEditMenu}
            />
          </TextField>
        </div>
        <div className="row-component test-copilot-snapshot-card-checkbox-row">
          <Checkbox
            className="checkbox-component"
            isSelected={snapshot.usageAllowedWithExhaustedQuota}
            onChange={this.onSnapshotUsageAllowedChanged(definition.key)}
            onDoubleClick={event => event.stopPropagation()}
          >
            <Checkbox.Content>
              <Checkbox.Control>
                <Checkbox.Indicator />
              </Checkbox.Control>
              <Label>Usage allowed with exhausted quota</Label>
            </Checkbox.Content>
          </Checkbox>
          <Checkbox
            className="checkbox-component"
            isSelected={snapshot.overageAllowedWithExhaustedQuota}
            onChange={this.onSnapshotOverageAllowedChanged(definition.key)}
            onDoubleClick={event => event.stopPropagation()}
          >
            <Checkbox.Content>
              <Checkbox.Control>
                <Checkbox.Indicator />
              </Checkbox.Control>
              <Label>Overage allowed with exhausted quota</Label>
            </Checkbox.Content>
          </Checkbox>
        </div>
      </Fieldset>
    )
  }

  private updateSnapshot(
    key: SnapshotKey,
    update: (snapshot: IEditableSnapshot) => IEditableSnapshot
  ) {
    this.setState(state => ({
      snapshots: {
        ...state.snapshots,
        [key]: update(state.snapshots[key]),
      },
    }))
  }

  private onLoginChanged = (login: string) => {
    this.setState({ login })
  }

  private onNameChanged = (name: string) => {
    this.setState({ name })
  }

  private onEndpointChanged = (endpoint: string) => {
    this.setState({ endpoint })
  }

  private onAvatarURLChanged = (avatarURL: string) => {
    this.setState({ avatarURL })
  }

  private onSnapshotEnabledChanged =
    (key: SnapshotKey) => (enabled: boolean) => {
      this.updateSnapshot(key, snapshot => ({ ...snapshot, enabled }))
    }

  private onSnapshotTokenBasedBillingChanged =
    (key: SnapshotKey) => (tokenBasedBilling: boolean) => {
      this.updateSnapshot(key, snapshot => ({ ...snapshot, tokenBasedBilling }))
    }

  private onSnapshotUnlimitedChanged =
    (key: SnapshotKey) => (isUnlimitedEntitlement: boolean) => {
      this.updateSnapshot(key, snapshot => ({
        ...snapshot,
        isUnlimitedEntitlement,
      }))
    }

  private onSnapshotUsageAllowedChanged =
    (key: SnapshotKey) => (usageAllowedWithExhaustedQuota: boolean) => {
      this.updateSnapshot(key, snapshot => ({
        ...snapshot,
        usageAllowedWithExhaustedQuota,
      }))
    }

  private onSnapshotOverageAllowedChanged =
    (key: SnapshotKey) => (overageAllowedWithExhaustedQuota: boolean) => {
      this.updateSnapshot(key, snapshot => ({
        ...snapshot,
        overageAllowedWithExhaustedQuota,
      }))
    }

  private onSnapshotEntitlementRequestsChanged =
    (key: SnapshotKey) => (entitlementRequests: string) => {
      this.updateSnapshot(key, snapshot => ({
        ...snapshot,
        entitlementRequests,
      }))
    }

  private onSnapshotUsedRequestsChanged =
    (key: SnapshotKey) => (usedRequests: string) => {
      this.updateSnapshot(key, snapshot => ({ ...snapshot, usedRequests }))
    }

  private onSnapshotRemainingPercentageChanged =
    (key: SnapshotKey) => (remainingPercentage: string) => {
      this.updateSnapshot(key, snapshot => ({
        ...snapshot,
        remainingPercentage,
      }))
    }

  private onSnapshotOverageChanged =
    (key: SnapshotKey) => (overage: string) => {
      this.updateSnapshot(key, snapshot => ({ ...snapshot, overage }))
    }

  private onSnapshotResetDateChanged =
    (key: SnapshotKey) => (resetDate: string) => {
      this.updateSnapshot(key, snapshot => ({ ...snapshot, resetDate }))
    }

  private onUseTokenBasedBillingPreset = () => {
    this.setState({
      snapshots: {
        chat: defaultSnapshot({
          tokenBasedBilling: true,
          isUnlimitedEntitlement: true,
          entitlementRequests: '-1',
          usedRequests: '0',
          remainingPercentage: '100',
        }),
        completions: defaultSnapshot({
          tokenBasedBilling: true,
          isUnlimitedEntitlement: true,
          entitlementRequests: '-1',
          usedRequests: '0',
          remainingPercentage: '100',
        }),
        premium_interactions: defaultSnapshot({
          tokenBasedBilling: true,
          entitlementRequests: '12.5',
          usedRequests: '2.5',
          remainingPercentage: '80',
        }),
        session: defaultSnapshot({
          enabled: false,
          tokenBasedBilling: true,
          entitlementRequests: '0',
          usedRequests: '0',
          remainingPercentage: '100',
        }),
        weekly: defaultSnapshot({
          enabled: false,
          tokenBasedBilling: true,
          entitlementRequests: '0',
          usedRequests: '0',
          remainingPercentage: '100',
        }),
      },
    })
  }

  private onUseRateLimitPreset = () => {
    const resetDate = new Date(Date.now() + 45 * 60 * 1000).toISOString()
    this.setState({
      snapshots: {
        ...getDefaultSnapshots(),
        session: defaultSnapshot({
          enabled: true,
          entitlementRequests: '0',
          usedRequests: '0',
          remainingPercentage: '35',
          resetDate,
        }),
        weekly: defaultSnapshot({
          enabled: true,
          entitlementRequests: '0',
          usedRequests: '0',
          remainingPercentage: '92',
        }),
      },
    })
  }
}

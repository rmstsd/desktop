import { Button, DatePicker, Flex, Form } from 'antd'
import dayjs, { type Dayjs } from 'dayjs'
import { ModalHost } from '../window/modal-host'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { showEditMenu } from '../lib/edit-menu'
import { TextField } from '../lib/antd-ui/textfield'
import { Input } from '../lib/antd-ui/input'
import { Checkbox } from '../lib/antd-ui/checkbox'
import { Label } from '../lib/antd-ui/label'
import { Modal } from '../lib/antd-ui/modal'
import { Fieldset } from '../lib/antd-ui/fieldset'
import * as React from 'react'
import { Account } from '../../models/account'
import { dateTimeFormat } from '../../lib/format-date'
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
  { key: 'chat', label: '聊天消息' },
  { key: 'completions', label: '代码补全' },
  { key: 'premium_interactions', label: '高级请求 / AI 积分' },
  { key: 'session', label: '会话限额' },
  { key: 'weekly', label: '每周限额' },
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
  readonly resetDate: Dayjs | null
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
    resetDate: null,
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
    resetDate: snapshot.resetDate?.toISOString(),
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
                测试 Copilot 用量卡片
              </Modal.Heading>
              <Button
                type="text"
                size="small"
                className="close"
                onClick={dismiss}
              >
                <span className="sr-only">关闭</span>
                <Octicon symbol={closeIcon} />
              </Button>
            </Modal.Header>
            <Form layout="vertical" onFinish={() => submit()} onReset={dismiss}>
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
                  <Flex
                    className="test-copilot-snapshot-card-footer-buttons"
                    gap="small"
                    wrap={true}
                    style={{ marginInlineEnd: 'auto' }}
                  >
                    <Button onClick={this.onUseTokenBasedBillingPreset}>
                      AI 积分预设
                    </Button>
                    <Button onClick={this.onUseRateLimitPreset}>
                      速率限制预设
                    </Button>
                  </Flex>
                  <Flex
                    className="action-button-group"
                    justify="end"
                    wrap={true}
                    gap="small"
                  >
                    <Button htmlType="reset">取消</Button>
                    <Button type="primary" htmlType="submit">完成</Button>
                  </Flex>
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
        <Fieldset.Legend>模拟账户</Fieldset.Legend>
        <div className="test-copilot-snapshot-card-grid">
          <TextField
            className="text-box-component"
            onChange={this.onLoginChanged}
            autoFocus
            value={this.state.login}
          >
            <Label>登录名</Label>
            <Input spellCheck={false} onContextMenu={showEditMenu} />
          </TextField>
          <TextField
            className="text-box-component"
            onChange={this.onNameChanged}
            value={this.state.name}
          >
            <Label>姓名</Label>
            <Input spellCheck={false} onContextMenu={showEditMenu} />
          </TextField>
          <TextField
            className="text-box-component"
            onChange={this.onEndpointChanged}
            value={this.state.endpoint}
          >
            <Label>服务地址</Label>
            <Input spellCheck={false} onContextMenu={showEditMenu} />
          </TextField>
          <TextField
            className="text-box-component"
            onChange={this.onAvatarURLChanged}
            value={this.state.avatarURL}
          >
            <Label>头像 URL</Label>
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
    const resetDateId = `snapshot-reset-date-${definition.key}`
    const setResetDate = (resetDate: Dayjs | null) =>
      this.updateSnapshot(definition.key, item => ({ ...item, resetDate }))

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
              <Label>启用</Label>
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
              <Label>按 token 计费</Label>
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
              <Label>不限量</Label>
            </Checkbox.Content>
          </Checkbox>
        </div>
        <div className="test-copilot-snapshot-card-grid">
          <TextField
            className="text-box-component"
            onChange={this.onSnapshotEntitlementRequestsChanged(definition.key)}
            value={snapshot.entitlementRequests}
          >
            <Label>请求总额度</Label>
            <Input spellCheck={false} onContextMenu={showEditMenu} />
          </TextField>
          <TextField
            className="text-box-component"
            onChange={this.onSnapshotUsedRequestsChanged(definition.key)}
            value={snapshot.usedRequests}
          >
            <Label>已用请求数</Label>
            <Input spellCheck={false} onContextMenu={showEditMenu} />
          </TextField>
          <TextField
            className="text-box-component"
            onChange={this.onSnapshotRemainingPercentageChanged(definition.key)}
            value={snapshot.remainingPercentage}
          >
            <Label>剩余百分比</Label>
            <Input spellCheck={false} onContextMenu={showEditMenu} />
          </TextField>
          <TextField
            className="text-box-component"
            onChange={this.onSnapshotOverageChanged(definition.key)}
            value={snapshot.overage}
          >
            <Label>超额用量</Label>
            <Input spellCheck={false} onContextMenu={showEditMenu} />
          </TextField>
          <Form.Item
            className="snapshot-reset-date"
            label="重置时间"
            htmlFor={resetDateId}
            style={{ marginBottom: 0 }}
          >
            <DatePicker
              id={resetDateId}
              value={snapshot.resetDate}
              format={dateTimeFormat}
              showTime={{ format: 'HH:mm' }}
              placeholder={dateTimeFormat}
              onContextMenu={showEditMenu}
              onChange={setResetDate}
              onBlur={event => {
                // 兼容手动输入的 ISO 时间，保留时区偏移和秒数。
                const input = event.target
                if (!(input instanceof HTMLInputElement)) return
                const value = input.value.trim()
                if (/^\d{4}-\d{2}-\d{2}T/.test(value)) {
                  const date = dayjs(new Date(value))
                  if (date.isValid()) {
                    setResetDate(date)
                  }
                }
              }}
            />
          </Form.Item>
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
              <Label>额度用尽后允许继续使用</Label>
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
              <Label>额度用尽后允许超额使用</Label>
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
    const resetDate = dayjs(Date.now()).add(45, 'minute')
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

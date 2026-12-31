import {
  Button,
  Checkbox,
  DatePicker,
  Flex,
  Form,
  Input,
  Typography,
} from 'antd'
import { dialogStyles, formStyles } from '../lib/antd-theme'
import dayjs, { type Dayjs } from 'dayjs'
import { ModalHost } from '../window/modal-host'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { showEditMenu } from '../lib/edit-menu'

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
            <Flex className="dialog-header" style={dialogStyles.header}>
              <Typography.Title
                id={headingId}
                level={4}
                style={dialogStyles.heading}
              >
                测试 Copilot 用量卡片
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
                className="dialog-content"
                vertical
                style={dialogStyles.body}
              >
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
              </Flex>
              <Flex className="dialog-footer" style={dialogStyles.footer}>
                <Flex
                  className="test-copilot-snapshot-card-footer-buttons"
                  gap="small"
                  wrap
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
                  wrap
                  gap="small"
                >
                  <Button htmlType="reset">取消</Button>
                  <Button type="primary" htmlType="submit">
                    完成
                  </Button>
                </Flex>
              </Flex>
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
      <fieldset
        className="test-copilot-snapshot-card-fieldset"
        style={formStyles.fieldset}
      >
        <legend style={formStyles.legend}>模拟账户</legend>
        <div className="test-copilot-snapshot-card-grid">
          <Form.Item
            layout="vertical"
            label="登录名"
            htmlFor="snapshot-login"
            style={formStyles.item}
          >
            <Input
              spellCheck={false}
              onContextMenu={showEditMenu}
              autoFocus
              value={this.state.login}
              onChange={event => this.onLoginChanged(event.currentTarget.value)}
              id="snapshot-login"
            />
          </Form.Item>
          <Form.Item
            layout="vertical"
            label="姓名"
            htmlFor="snapshot-name"
            style={formStyles.item}
          >
            <Input
              spellCheck={false}
              onContextMenu={showEditMenu}
              value={this.state.name}
              onChange={event => this.onNameChanged(event.currentTarget.value)}
              id="snapshot-name"
            />
          </Form.Item>
          <Form.Item
            layout="vertical"
            label="服务地址"
            htmlFor="snapshot-endpoint"
            style={formStyles.item}
          >
            <Input
              spellCheck={false}
              onContextMenu={showEditMenu}
              value={this.state.endpoint}
              onChange={event =>
                this.onEndpointChanged(event.currentTarget.value)
              }
              id="snapshot-endpoint"
            />
          </Form.Item>
          <Form.Item
            layout="vertical"
            label="头像 URL"
            htmlFor="snapshot-avatar-url"
            style={formStyles.item}
          >
            <Input
              spellCheck={false}
              onContextMenu={showEditMenu}
              value={this.state.avatarURL}
              onChange={event =>
                this.onAvatarURLChanged(event.currentTarget.value)
              }
              id="snapshot-avatar-url"
            />
          </Form.Item>
        </div>
      </fieldset>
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
      <fieldset
        className="test-copilot-snapshot-card-fieldset"
        key={definition.key}
        style={formStyles.fieldset}
      >
        <legend style={formStyles.legend}>{definition.label}</legend>
        <div className="row-component test-copilot-snapshot-card-checkbox-row">
          <Checkbox
            className="checkbox-component"
            checked={snapshot.enabled}
            onChange={event =>
              this.onSnapshotEnabledChanged(definition.key)(
                event.target.checked
              )
            }
          >
            启用
          </Checkbox>
          <Checkbox
            className="checkbox-component"
            checked={snapshot.tokenBasedBilling}
            onChange={event =>
              this.onSnapshotTokenBasedBillingChanged(definition.key)(
                event.target.checked
              )
            }
          >
            按 token 计费
          </Checkbox>
          <Checkbox
            className="checkbox-component"
            checked={snapshot.isUnlimitedEntitlement}
            onChange={event =>
              this.onSnapshotUnlimitedChanged(definition.key)(
                event.target.checked
              )
            }
          >
            不限量
          </Checkbox>
        </div>
        <div className="test-copilot-snapshot-card-grid">
          <Form.Item
            layout="vertical"
            label="请求总额度"
            htmlFor={`snapshot-entitlement-requests-${definition.key}`}
            style={formStyles.item}
          >
            <Input
              spellCheck={false}
              onContextMenu={showEditMenu}
              value={snapshot.entitlementRequests}
              onChange={event =>
                this.onSnapshotEntitlementRequestsChanged(definition.key)(
                  event.currentTarget.value
                )
              }
              id={`snapshot-entitlement-requests-${definition.key}`}
            />
          </Form.Item>
          <Form.Item
            layout="vertical"
            label="已用请求数"
            htmlFor={`snapshot-used-requests-${definition.key}`}
            style={formStyles.item}
          >
            <Input
              spellCheck={false}
              onContextMenu={showEditMenu}
              value={snapshot.usedRequests}
              onChange={event =>
                this.onSnapshotUsedRequestsChanged(definition.key)(
                  event.currentTarget.value
                )
              }
              id={`snapshot-used-requests-${definition.key}`}
            />
          </Form.Item>
          <Form.Item
            layout="vertical"
            label="剩余百分比"
            htmlFor={`snapshot-remaining-percentage-${definition.key}`}
            style={formStyles.item}
          >
            <Input
              spellCheck={false}
              onContextMenu={showEditMenu}
              value={snapshot.remainingPercentage}
              onChange={event =>
                this.onSnapshotRemainingPercentageChanged(definition.key)(
                  event.currentTarget.value
                )
              }
              id={`snapshot-remaining-percentage-${definition.key}`}
            />
          </Form.Item>
          <Form.Item
            layout="vertical"
            label="超额用量"
            htmlFor={`snapshot-overage-${definition.key}`}
            style={formStyles.item}
          >
            <Input
              spellCheck={false}
              onContextMenu={showEditMenu}
              value={snapshot.overage}
              onChange={event =>
                this.onSnapshotOverageChanged(definition.key)(
                  event.currentTarget.value
                )
              }
              id={`snapshot-overage-${definition.key}`}
            />
          </Form.Item>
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
            checked={snapshot.usageAllowedWithExhaustedQuota}
            onChange={event =>
              this.onSnapshotUsageAllowedChanged(definition.key)(
                event.target.checked
              )
            }
          >
            额度用尽后允许继续使用
          </Checkbox>
          <Checkbox
            className="checkbox-component"
            checked={snapshot.overageAllowedWithExhaustedQuota}
            onChange={event =>
              this.onSnapshotOverageAllowedChanged(definition.key)(
                event.target.checked
              )
            }
          >
            额度用尽后允许超额使用
          </Checkbox>
        </div>
      </fieldset>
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

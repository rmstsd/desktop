import * as React from 'react'
import { Alert, Checkbox, Flex, Form, Input, Modal, Typography } from 'antd'
import { showContextualMenu } from '../../lib/menu-item'
import { formatPath } from '../../lib/path'
import type { RemoteChange } from '../../lib/git/remote-actions'
import { Branch, BranchType } from '../../models/branch'
import type { IRemote } from '../../models/remote'
import type { Repository } from '../../models/repository'
import type { Dispatcher } from '../dispatcher'
import { desktopToken as token } from '../lib/antd-theme'
import { writeClipboardText } from '../main-process-proxy'
import { Octicon } from '../octicons'
import * as icons from '../octicons/octicons.generated'

export interface RemoteDialogState {
  readonly kind: RemoteChange['kind']
  readonly remote: IRemote
}

export function showRemoteMenu(
  event: React.MouseEvent,
  repository: Repository,
  dispatcher: Dispatcher,
  name: string,
  locked: boolean,
  open: (state: RemoteDialogState) => void
) {
  const withRemote =
    (action: (remote: IRemote) => void | Promise<unknown>) => () =>
      dispatcher
        .getRemote(repository, name)
        .then(action)
        .catch(error => dispatcher.postError(error))

  return showContextualMenu(
    [
      {
        label: `获取 ${name}`,
        icon: <Octicon symbol={icons.download} />,
        enabled: !locked,
        action: withRemote(remote =>
          dispatcher.fetchRemote(repository, remote)
        ),
      },
      { type: 'separator' },
      {
        label: `取消关联 '${name}'`,
        icon: <Octicon symbol={icons.unlink} />,
        enabled: !locked,
        action: withRemote(remote => open({ kind: 'remove', remote })),
      },
      { type: 'separator' },
      {
        label: `编辑 '${name}'`,
        icon: <Octicon symbol={icons.pencil} />,
        enabled: !locked,
        action: withRemote(remote => open({ kind: 'edit', remote })),
      },
      { type: 'separator' },
      {
        label: '批量创建本地分支',
        icon: <Octicon symbol={icons.check} />,
        enabled: !locked,
        action: withRemote(remote => open({ kind: 'track', remote })),
      },
      { type: 'separator' },
      {
        label: '复制名称',
        icon: <Octicon symbol={icons.copy} />,
        action: () => writeClipboardText(name),
      },
      {
        label: '复制远程 URL',
        icon: <Octicon symbol={icons.link} />,
        action: withRemote(remote =>
          writeClipboardText(formatPath(remote.url))
        ),
      },
    ],
    event
  )
}

interface RemoteDialogProps {
  readonly state: RemoteDialogState
  readonly repository: Repository
  readonly dispatcher: Dispatcher
  readonly branches: ReadonlyArray<Branch>
  readonly currentName?: string
  readonly locked: boolean
  readonly close: () => void
}

export function RemoteDialog({
  state: { kind, remote },
  repository,
  dispatcher,
  branches,
  currentName,
  locked,
  close,
}: RemoteDialogProps) {
  const [form] = Form.useForm<IRemote>()
  const [error, setError] = React.useState('')
  const [saving, setSaving] = React.useState(false)
  const names = React.useMemo(() => {
    if (kind !== 'track') return []
    const local = new Set(
      branches.filter(b => b.type === BranchType.Local).map(b => b.name)
    )
    if (currentName) local.add(currentName)
    return branches
      .filter(b => b.remoteName === remote.name)
      .map(b => b.nameWithoutRemote)
      .filter(name => name !== 'HEAD' && !local.has(name))
      .sort((a, b) => a.localeCompare(b))
  }, [branches, currentName, kind, remote.name])
  const [selected, setSelected] = React.useState(names)
  const selectedNames = new Set(selected)
  const pending = names.filter(name => selectedNames.has(name))
  const removing = kind === 'remove'
  const editing = kind === 'edit'

  const submit = async (values: IRemote) => {
    if (saving || locked) return
    let change: RemoteChange
    if (editing) {
      const url = values.url.trim()
      change = {
        kind: 'edit',
        name: values.name.trim(),
        url: url === formatPath(remote.url) ? remote.url : url,
      }
    } else if (removing) {
      change = { kind: 'remove' }
    } else {
      if (!pending.length) return
      change = { kind: 'track', branches: pending }
    }
    setSaving(true)
    setError('')
    try {
      await dispatcher.applyRemoteChange(repository, remote, change)
      close()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      title={
        editing
          ? '编辑远程仓库'
          : removing
            ? '取消关联远程仓库'
            : '批量创建本地分支'
      }
      onCancel={() => {
        if (!saving) close()
      }}
      cancelText="取消"
      okText={
        editing
          ? '保存'
          : removing
            ? '取消关联'
            : `创建 ${pending.length} 个分支`
      }
      okButtonProps={{
        danger: removing,
        disabled: locked || (kind === 'track' && !pending.length),
      }}
      confirmLoading={saving}
      onOk={() => form.submit()}
    >
      <Form
        form={form}
        layout="vertical"
        initialValues={{ name: remote.name, url: formatPath(remote.url) }}
        onFinish={submit}
      >
        {editing ? (
          <>
            <Form.Item
              name="name"
              label="远程名称"
              rules={[
                { required: true, whitespace: true, message: '请输入远程名称' },
                {
                  pattern: /^[^-\s/][^\s/]*$/,
                  message: '名称不能以 - 开头，不能包含空格或 /',
                },
              ]}
            >
              <Input />
            </Form.Item>
            <Form.Item
              name="url"
              label="远程 URL"
              rules={[
                { required: true, whitespace: true, message: '请输入远程 URL' },
              ]}
            >
              <Input />
            </Form.Item>
          </>
        ) : removing ? (
          <Flex vertical gap={token.marginXS}>
            <Typography.Text strong>{remote.name}</Typography.Text>
            <Typography.Text
              type="secondary"
              style={{ overflowWrap: 'anywhere' }}
            >
              {formatPath(remote.url)}
            </Typography.Text>
            <Typography.Text>
              将移除本地的远程配置和对应的远程跟踪引用。保留本地分支和服务器上的仓库。
            </Typography.Text>
          </Flex>
        ) : names.length === 0 ? (
          <Typography.Text>
            {remote.name} 暂无可创建的分支，本地同名分支已跳过。
          </Typography.Text>
        ) : (
          <Flex vertical gap={token.marginSM}>
            <Typography.Text>
              新分支将跟踪 {remote.name}{' '}
              下的对应分支。跳过本地同名分支，不切换当前分支。
            </Typography.Text>
            <Checkbox
              checked={pending.length === names.length}
              indeterminate={
                pending.length > 0 && pending.length < names.length
              }
              onChange={event => setSelected(event.target.checked ? names : [])}
            >
              全选（{pending.length}/{names.length}）
            </Checkbox>
            <Checkbox.Group
              value={pending}
              onChange={setSelected}
              options={names}
              style={{
                display: 'grid',
                gap: token.marginXS,
                maxHeight: '40vh',
                overflow: 'auto',
                overflowWrap: 'anywhere',
              }}
            />
          </Flex>
        )}
        {error && (
          <Alert
            type="error"
            title={error}
            style={{ marginTop: token.marginSM }}
          />
        )}
      </Form>
    </Modal>
  )
}

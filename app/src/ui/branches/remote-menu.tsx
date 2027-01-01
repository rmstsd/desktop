import * as React from 'react'
import { Alert, Flex, Form, Input, Modal, Typography } from 'antd'
import { showContextualMenu } from '../../lib/menu-item'
import { formatPath } from '../../lib/path'
import type { RemoteChange } from '../../lib/git/remote-actions'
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
  readonly locked: boolean
  readonly close: () => void
}

export function RemoteDialog({
  state: { kind, remote },
  repository,
  dispatcher,
  locked,
  close,
}: RemoteDialogProps) {
  const [form] = Form.useForm<IRemote>()
  const [error, setError] = React.useState('')
  const [saving, setSaving] = React.useState(false)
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
    } else {
      change = { kind: 'remove' }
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
      title={editing ? '编辑远程仓库' : '取消关联远程仓库'}
      onCancel={() => {
        if (!saving) close()
      }}
      cancelText="取消"
      okText={editing ? '保存' : '取消关联'}
      okButtonProps={{ danger: !editing, disabled: locked }}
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
        ) : (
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

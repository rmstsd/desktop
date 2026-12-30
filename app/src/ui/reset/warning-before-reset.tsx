import * as React from 'react'
import { Button, Flex, Typography } from 'antd'
import type { Commit } from '../../models/commit'
import type { Repository } from '../../models/repository'
import type { Dispatcher } from '../dispatcher'
import { desktopToken as token } from '../lib/antd-theme'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'
import { DialogPreferredFocusClassName, ModalHost } from '../window/modal-host'

interface IWarningBeforeResetProps {
  readonly dispatcher: Pick<Dispatcher, 'resetToCommit'>
  readonly repository: Repository
  readonly commit: Commit
  readonly onDismissed: () => void
}

/** 确认在有未提交更改时重置当前本地分支。 */
export function WarningBeforeReset({
  dispatcher,
  repository,
  commit,
  onDismissed,
}: IWarningBeforeResetProps) {
  const [resetting, setResetting] = React.useState(false)

  const onSubmit = async () => {
    setResetting(true)
    try {
      await dispatcher.resetToCommit(repository, commit, false)
    } finally {
      setResetting(false)
    }
    onDismissed()
  }

  return (
    <ModalHost
      id="warning-before-reset"
      onDismissed={onDismissed}
      dismissDisabled={resetting}
      onSubmit={onSubmit}
      role="alertdialog"
      ariaDescribedBy="reset-warning-message"
      className="warning"
    >
      {({ headingId, dismiss, submit }) => (
        <>
          <Flex
            className="dialog-header"
            align="center"
            gap={token.marginXS}
            style={{ padding: `${token.paddingSM}px ${token.paddingLG}px` }}
          >
            <Typography.Title
              level={5}
              id={headingId}
              style={{ margin: 0, flex: 1 }}
            >
              重置到此提交
            </Typography.Title>
            <Button
              type="text"
              size="small"
              className="close"
              title="关闭"
              onClick={dismiss}
              icon={<Octicon symbol={closeIcon} />}
            />
          </Flex>
          <Flex
            id="reset-warning-message"
            className="dialog-content"
            vertical
            gap={token.marginXS}
            style={{ padding: token.paddingLG, paddingTop: token.paddingXS }}
          >
            <Typography.Text>
              当前本地分支将回退到提交{' '}
              <Typography.Text code>{commit.shortSha}</Typography.Text>
              ，远程分支保持不变。
            </Typography.Text>
            <Typography.Text>
              工作区文件会保留，后续提交的改动会回到“更改”列表。
            </Typography.Text>
            <Typography.Text type="warning">
              你有未提交的更改。重置会取消暂存，仅保存在暂存区的内容可能丢失。
            </Typography.Text>
          </Flex>
          <Flex
            className="dialog-footer"
            justify="end"
            gap={token.marginXS}
            wrap
            style={{
              padding: `${token.paddingSM}px ${token.paddingLG}px`,
              background: token.colorBgLayout,
              borderTop: `${token.lineWidth}px solid ${token.colorBorderSecondary}`,
            }}
          >
            <Button className={DialogPreferredFocusClassName} onClick={dismiss}>
              取消
            </Button>
            <Button type="primary" loading={resetting} onClick={() => submit()}>
              重置本地分支
            </Button>
          </Flex>
        </>
      )}
    </ModalHost>
  )
}

import * as React from 'react'
import { Button, Checkbox, Flex, Form, Typography } from 'antd'
import type { Branch } from '../../models/branch'
import type { Repository } from '../../models/repository'
import type { Dispatcher } from '../dispatcher'
import { desktopToken as token } from '../lib/antd-theme'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'
import { DialogPreferredFocusClassName, ModalHost } from '../window/modal-host'

interface IDeleteRemoteBranchProps {
  readonly dispatcher: Pick<
    Dispatcher,
    'deleteLocalBranch' | 'deleteRemoteBranch' | 'postError'
  >
  readonly repository: Repository
  readonly branch: Branch
  readonly onDismissed: () => void
  readonly onDeleted: (repository: Repository) => void
}

interface IDeleteBranchProps extends IDeleteRemoteBranchProps {
  readonly existsOnRemote: boolean
  readonly checkoutTarget?: Branch
}

/** Confirm deleting a local branch and, optionally, its upstream. */
export function DeleteBranch(props: IDeleteBranchProps) {
  return <BranchDeletionDialog {...props} remoteOnly={false} />
}

/** Confirm deleting a remote branch without changing local branches. */
export function DeleteRemoteBranch(props: IDeleteRemoteBranchProps) {
  return <BranchDeletionDialog {...props} remoteOnly={true} />
}

function BranchDeletionDialog(
  props:
    | (IDeleteBranchProps & { readonly remoteOnly: false })
    | (IDeleteRemoteBranchProps & { readonly remoteOnly: true })
) {
  const { branch, repository, dispatcher, remoteOnly } = props
  const [includeRemote, setIncludeRemote] = React.useState(false)
  const [deleting, setDeleting] = React.useState(false)
  const checkoutTarget = props.remoteOnly === false && props.checkoutTarget
  const upstream =
    props.remoteOnly === false &&
    props.existsOnRemote &&
    branch.upstreamRemoteName
      ? branch.upstream
      : null
  const title = remoteOnly ? '删除远程分支' : '删除本地分支'
  const deleteBoth = upstream !== null && includeRemote

  const confirm = async () => {
    if (deleting) {
      return
    }

    setDeleting(true)
    try {
      const deleted = remoteOnly
        ? await dispatcher.deleteRemoteBranch(repository, branch)
        : await dispatcher.deleteLocalBranch(repository, branch, deleteBoth)
      if (deleted) {
        props.onDeleted(repository)
      }
    } catch (error) {
      await dispatcher.postError(error)
    } finally {
      props.onDismissed()
    }
  }

  return (
    <ModalHost
      id="delete-branch"
      role="alertdialog"
      ariaDescribedBy="delete-branch-confirmation-message"
      className={
        remoteOnly
          ? 'delete-remote-branch-dialog'
          : 'delete-local-branch-dialog'
      }
      onDismissed={props.onDismissed}
      dismissDisabled={deleting}
    >
      {({ headingId, dismiss }) => (
        <Form className="delete-branch-form" disabled={deleting}>
          <Flex
            className="dialog-header delete-branch-header"
            align="center"
            justify="space-between"
            style={{ padding: `${token.paddingSM}px ${token.paddingLG}px` }}
          >
            <Typography.Title id={headingId} level={5} style={{ margin: 0 }}>
              {title}
            </Typography.Title>
            <Button
              type="text"
              size="small"
              className="close"
              title="关闭"
              icon={<Octicon symbol={closeIcon} />}
              onClick={dismiss}
            />
          </Flex>
          <Flex
            id="delete-branch-confirmation-message"
            className="dialog-content delete-branch-content"
            vertical={true}
            gap={token.marginSM}
            style={{ padding: token.paddingLG, paddingTop: token.paddingXS }}
          >
            <Typography.Text>
              确定要{title}{' '}
              <Typography.Text code={true}>{branch.name}</Typography.Text> 吗？
            </Typography.Text>
            {checkoutTarget && (
              <Typography.Text>
                删除前会先切换到分支{' '}
                <Typography.Text code={true}>
                  {checkoutTarget.name}
                </Typography.Text>
                。
              </Typography.Text>
            )}
            {upstream && (
              <Form.Item style={{ marginBottom: 0 }}>
                <Checkbox
                  checked={includeRemote}
                  onChange={event => setIncludeRemote(event.target.checked)}
                >
                  同时删除远程分支{' '}
                  <Typography.Text code={true}>{upstream}</Typography.Text>
                </Checkbox>
              </Form.Item>
            )}
            <Typography.Text type="danger">
              {remoteOnly && '本地分支会保留。'}
              {(remoteOnly || deleteBoth) && '删除远程分支可能影响其他协作者。'}
              此操作无法撤销。
            </Typography.Text>
          </Flex>
          <Flex
            className="dialog-footer delete-branch-actions"
            justify="end"
            gap={token.marginXS}
            style={{
              padding: `${token.paddingSM}px ${token.paddingLG}px`,
              background: token.colorBgLayout,
              borderTop: `${token.lineWidth}px solid ${token.colorBorderSecondary}`,
            }}
          >
            <Button className={DialogPreferredFocusClassName} onClick={dismiss}>
              取消
            </Button>
            <Button
              type="primary"
              danger={true}
              htmlType="button"
              onClick={confirm}
            >
              {deleting
                ? '正在删除…'
                : deleteBoth
                  ? '删除本地和远程分支'
                  : title}
            </Button>
          </Flex>
        </Form>
      )}
    </ModalHost>
  )
}

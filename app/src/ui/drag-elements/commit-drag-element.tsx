import { Badge, Flex, Typography } from 'antd'
import classNames from 'classnames'
import * as React from 'react'
import { dragAndDropManager } from '../../lib/drag-and-drop-manager'
import { Commit } from '../../models/commit'
import { DropTarget, DropTargetType } from '../../models/drag-drop'
import { desktopToken as token } from '../lib/antd-theme'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'

interface ICommitDragElementProps {
  readonly commit: Commit
  readonly selectedCommits: ReadonlyArray<Commit>
  readonly isKeyboardInsertion?: boolean
  readonly reorderingEnabled?: boolean
}

function subscribeToDropTarget(onChange: () => void) {
  const subscription = dragAndDropManager.onDropTargetChanged(onChange)
  return () => subscription.dispose()
}

function getDragInstructions(
  target: DropTarget | null,
  count: number,
  keyboard: boolean,
  reorderingEnabled: boolean
) {
  if (keyboard) {
    return '按 ↑ ↓ 选择位置，回车确认'
  }

  switch (target?.type) {
    case DropTargetType.Branch:
      return `拣选到 ${target.branchName}`
    case DropTargetType.Commit:
      return `将 ${count + 1} 个提交压缩为一个`
    case DropTargetType.ListInsertionPoint:
      return `将 ${count} 个提交移到此处`
    default:
      return reorderingEnabled ? '拖到提交之间调整顺序' : '拖到分支以拣选'
  }
}

/** A compact preview shared by pointer and keyboard reordering. */
export function CommitDragElement({
  commit,
  selectedCommits,
  isKeyboardInsertion = false,
  reorderingEnabled = false,
}: ICommitDragElementProps) {
  const target = React.useSyncExternalStore(
    subscribeToDropTarget,
    () => dragAndDropManager.dropTarget
  )
  const count = selectedCommits.length
  const squashing = target?.type === DropTargetType.Commit
  const accent = squashing ? token.colorWarning : token.colorPrimary
  const instructions = getDragInstructions(
    target,
    count,
    isKeyboardInsertion,
    reorderingEnabled
  )

  return (
    <Flex
      id="commit-drag-element"
      className={classNames('commit-drag-preview', {
        'multiple-selected': count > 1,
        'in-keyboard-insertion-mode': isKeyboardInsertion,
      })}
      vertical={true}
      gap={token.marginXXS}
      style={{
        width: token.controlHeight * 9,
        maxWidth: `calc(100vw - ${token.margin * 2}px)`,
        padding: `${token.paddingXS}px ${token.paddingSM}px`,
        border: `${token.lineWidth}px solid ${squashing ? token.colorWarningBorder : token.colorPrimaryBorder}`,
        borderRadius: token.borderRadiusLG,
        background: token.colorBgElevated,
        boxShadow: token.boxShadowSecondary,
        pointerEvents: 'none',
        userSelect: 'none',
      }}
    >
      <Flex
        className="commit-drag-summary"
        align="center"
        gap={token.marginXS}
        style={{ minWidth: 0, color: accent }}
      >
        <Octicon symbol={octicons.gitCommit} height={token.fontSizeLG} />
        <Typography.Text strong={true} ellipsis={true} style={{ flex: 1 }}>
          {commit.summary || '空提交信息'}
        </Typography.Text>
        {count > 1 && (
          <Badge color={accent} count={count} overflowCount={count} />
        )}
      </Flex>
      <Flex
        className="commit-drag-instructions"
        align="center"
        justify="space-between"
        gap={token.marginXS}
      >
        <Typography.Text
          ellipsis={true}
          style={{
            color:
              target || isKeyboardInsertion ? accent : token.colorTextSecondary,
          }}
        >
          {instructions}
        </Typography.Text>
        <Typography.Text type="secondary" style={{ flex: 'none' }}>
          Esc 取消
        </Typography.Text>
      </Flex>
    </Flex>
  )
}

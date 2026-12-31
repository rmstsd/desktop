import { Button, Flex, Tooltip, Typography } from 'antd'
import { formatPath } from '../../lib/path'
import { copyText } from '../lib/copy-text'
import { desktopToken as token } from '../lib/antd-theme'
import { Octicon } from '../octicons'
import {
  check,
  copy,
  gitCommit,
  kebabHorizontal,
} from '../octicons/octicons.generated'
import type { ISecretLocation } from './push-protection-error-dialog'

interface IPushProtectionErrorLocationProps {
  readonly location: ISecretLocation
  readonly expanded: boolean
  readonly onToggle?: () => void
}

/** Render one location per virtual row, including when a result is expanded. */
export function PushProtectionErrorLocation({
  location,
  expanded,
  onToggle,
}: IPushProtectionErrorLocationProps) {
  const path = formatPath(location.path)
  const toggleText = expanded ? '收起其他位置' : '显示更多位置'
  return (
    <Flex
      className="secret-location-details"
      align="center"
      gap={token.marginXXS}
      style={{ width: '100%', minWidth: 0, paddingInline: token.paddingXS }}
    >
      <Octicon symbol={gitCommit} />
      <Typography.Text className="commit-sha selectable-text">
        {location.commitSha.slice(0, 7)}
      </Typography.Text>
      <Tooltip title="复制完整提交 SHA">
        <Button
          type="text"
          size="small"
          className="copy-button"
          onClick={event => copyText(event.currentTarget, location.commitSha)}
        >
          <Octicon symbol={copy} className="copy-icon" />
          <Octicon symbol={check} className="copied-icon" />
          <span role="status" className="sr-only" />
        </Button>
      </Tooltip>
      <Typography.Text
        className="secret-path selectable-text"
        ellipsis={{ tooltip: path }}
        style={{ flex: 1, minWidth: 0 }}
      >
        {path}
      </Typography.Text>
      <span>第 {location.lineNumber} 行</span>
      {onToggle && (
        <Tooltip title={toggleText}>
          <Button
            type="text"
            size="small"
            onClick={onToggle}
            icon={<Octicon symbol={kebabHorizontal} />}
          />
        </Tooltip>
      )}
    </Flex>
  )
}

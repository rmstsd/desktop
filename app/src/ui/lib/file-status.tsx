import { Flex, Tooltip } from 'antd'
import { mapStatus } from '../../lib/status'
import { AppFileStatus } from '../../models/status'
import { Octicon, iconForStatus } from '../octicons'
import { desktopToken as token } from './antd-theme'

const statusStyles = {
  New: { label: '新增', color: token.colorSuccess },
  Modified: { label: '已修改', color: token.colorWarning },
  Deleted: { label: '已删除', color: token.colorError },
  Renamed: { label: '已重命名', color: token.colorPrimary },
  Copied: { label: '已复制', color: token.colorPrimary },
  Conflicted: { label: '冲突', color: token.colorError },
  Resolved: { label: '已解决', color: token.colorSuccess },
}

interface IFileStatusProps {
  readonly status: AppFileStatus
  readonly focused?: boolean
  readonly showLabel?: boolean
}

/** Shared status indicator for the file lists and the current diff. */
export function FileStatus({ status, focused, showLabel }: IFileStatusProps) {
  const { color, label } = statusStyles[mapStatus(status)]
  return (
    <Tooltip title={showLabel ? null : label} open={focused || undefined}>
      <Flex
        align="center"
        gap={token.marginXXS}
        style={{ flex: 'none', color }}
      >
        <Octicon symbol={iconForStatus(status)} height={token.fontSizeLG} />
        {showLabel && label}
      </Flex>
    </Tooltip>
  )
}

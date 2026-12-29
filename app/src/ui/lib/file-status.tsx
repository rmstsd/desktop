import { Tooltip, Typography } from 'antd'
import { hasUnresolvedConflicts } from '../../lib/status'
import type { ManualConflictResolution } from '../../models/manual-conflict-resolution'
import { AppFileStatus, isConflictedFileStatus } from '../../models/status'
import { desktopToken as token } from './antd-theme'

// Give each change its own silhouette inside the folded page so that it
// stays distinguishable at list size, even without the status color.
const fileIcons = {
  New: {
    label: '新增',
    color: token.colorSuccess,
    mark: <path d="M5.25 9.5h5.5M8 6.75v5.5" />,
  },
  Untracked: {
    label: '未跟踪',
    color: token.colorSuccess,
    mark: (
      <path d="M6.3 7.75C6.8 6 10 6.2 9.7 8.15c-.15 1-1.7 1.1-1.7 2M8 12.3v.05" />
    ),
  },
  Modified: {
    label: '已修改',
    color: token.colorWarning,
    mark: (
      <path
        fill="currentColor"
        stroke="none"
        d="m4.75 13 .4-2.25 3.2-3.2 1.85 1.85L7 12.6ZM8.95 6.95l.55-.55a.8.8 0 0 1 1.13 0l.72.72a.8.8 0 0 1 0 1.13l-.55.55Z"
      />
    ),
  },
  Deleted: {
    label: '已删除',
    color: token.colorError,
    mark: <path d="M5.25 9.5h5.5" />,
  },
  Renamed: {
    label: '已重命名',
    color: token.colorInfo,
    mark: <path d="M5 9.5h6m-2.5-2.5L11 9.5 8.5 12" />,
  },
  Copied: {
    label: '已复制',
    color: token.purple6,
    mark: <path d="M7 8.5h4v4H7zM5 10.25V6.5h3.75" strokeWidth="1.25" />,
  },
  Conflicted: {
    label: '冲突',
    color: token.colorError,
    mark: <path d="M8 6.5V10m0 2.25v.05" strokeWidth="1.85" />,
  },
  Resolved: {
    label: '已解决',
    color: token.colorSuccess,
    mark: <path d="m5 9.5 2 2 4-4.25" />,
  },
  Unchanged: {
    label: undefined,
    color: token.colorTextTertiary,
    mark: <path d="M5.25 8h5.5m-5.5 3h4" strokeWidth="1.25" />,
  },
}

function fileIconKind(
  status?: AppFileStatus,
  resolution?: ManualConflictResolution
) {
  if (!status) {
    return 'Unchanged'
  }
  if (
    isConflictedFileStatus(status) &&
    !hasUnresolvedConflicts(status, resolution)
  ) {
    return 'Resolved'
  }
  return status.kind
}

/** The file itself carries the status in both list and tree views. */
export function FileIcon({
  status,
  focused,
  manualResolution,
}: {
  readonly status?: AppFileStatus
  readonly focused?: boolean
  readonly manualResolution?: ManualConflictResolution
}) {
  const kind = fileIconKind(status, manualResolution)
  const { color, label, mark } = fileIcons[kind]
  const icon = (
    <svg
      className="file-icon"
      data-status={kind}
      width={token.size}
      height={token.size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinejoin="round"
      strokeLinecap="round"
      style={{ color, flex: 'none', display: 'block' }}
    >
      <path
        d="M4 1h5.5l4 4v8.5A1.5 1.5 0 0 1 12 15H4a1.5 1.5 0 0 1-1.5-1.5v-11A1.5 1.5 0 0 1 4 1Z"
        fill="currentColor"
        fillOpacity=".08"
      />
      <path
        d="M9.5 1.25v2.5A1.25 1.25 0 0 0 10.75 5h2.5"
        fill="currentColor"
        fillOpacity=".18"
      />
      <g strokeWidth="1.6">{mark}</g>
    </svg>
  )
  return label ? (
    <Tooltip title={label} open={focused || undefined}>
      {icon}
    </Tooltip>
  ) : (
    icon
  )
}

/** Text companion to the leading file icon in the diff header. */
export function FileStatusLabel({
  status,
  manualResolution,
}: {
  readonly status: AppFileStatus
  readonly manualResolution?: ManualConflictResolution
}) {
  const { color, label } = fileIcons[fileIconKind(status, manualResolution)]
  return (
    <Typography.Text
      className="file-status-label"
      style={{ flex: 'none', color }}
    >
      {label}
    </Typography.Text>
  )
}

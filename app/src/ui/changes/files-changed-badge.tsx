import { Badge } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import { formatCompactNumber } from '../../lib/format-number'

interface IFilesChangedBadgeProps {
  readonly filesChangedCount: number
}

/** Displays number of files that have changed */
export function FilesChangedBadge({
  filesChangedCount,
}: IFilesChangedBadgeProps) {
  return (
    <Badge
      count={formatCompactNumber(filesChangedCount)}
      color={token.colorPrimary}
      size="small"
      styles={{ indicator: { boxShadow: 'none' } }}
    />
  )
}

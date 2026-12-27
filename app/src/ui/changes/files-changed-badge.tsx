import { Chip } from '../lib/antd-ui/chip'
import { formatCompactNumber } from '../../lib/format-number'

interface IFilesChangedBadgeProps {
  readonly filesChangedCount: number
}

/** Displays number of files that have changed */
export function FilesChangedBadge({ filesChangedCount }: IFilesChangedBadgeProps) {
  return (
    <Chip className="counter" color="accent" size="sm" variant="soft">
      {formatCompactNumber(filesChangedCount)}
    </Chip>
  )
}

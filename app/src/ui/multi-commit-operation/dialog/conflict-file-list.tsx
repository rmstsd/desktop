import * as React from 'react'
import { desktopToken as token } from '../../lib/antd-theme'
import { List } from '../../lib/list'

const rowHeight = token.controlHeightLG + token.padding

interface IConflictFileListProps {
  readonly className: string
  readonly rowCount: number
  readonly rowRenderer: (index: number) => React.JSX.Element | null
}

/** Keep paths and their resolution controls in the same virtual row. */
export function ConflictFileList({
  className,
  rowCount,
  rowRenderer,
}: IConflictFileListProps) {
  const [focused, setFocused] = React.useState<number>()
  if (rowCount === 0) {
    return null
  }

  return (
    <div
      className={className}
      style={{
        flexShrink: 0,
        height: Math.min(rowCount, 6) * rowHeight,
        maxHeight: '40vh',
        margin: 0,
        padding: 0,
      }}
    >
      <List
        role="list"
        rowCount={rowCount}
        rowHeight={rowHeight}
        selectedRows={
          focused !== undefined && focused < rowCount ? [focused] : []
        }
        onSelectedRowChanged={setFocused}
        onRowFocus={setFocused}
        rowRenderer={index => (
          <div
            className="conflict-file-row"
            style={{ width: '100%', paddingRight: token.paddingSM }}
          >
            {rowRenderer(index)}
          </div>
        )}
      />
    </div>
  )
}

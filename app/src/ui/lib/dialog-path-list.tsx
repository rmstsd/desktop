import * as React from 'react'
import { desktopToken as token } from './antd-theme'
import { List } from './list'
import { PathText } from './path-text'

interface IDialogPathListProps {
  readonly className: string
  readonly items: ReadonlyArray<string | { readonly path: string }>
}

/** Keep the dialog's default focus on its controls while listing affected paths. */
export function DialogPathList({ className, items }: IDialogPathListProps) {
  const [activeRow, setActiveRow] = React.useState(-1)
  if (items.length === 0) return null

  const rowHeight = token.controlHeightSM
  return (
    <div
      className={className}
      style={{
        flex: 'none',
        minWidth: 0,
        height: Math.min(items.length, 7) * rowHeight,
        maxHeight: '30vh',
        overflow: 'hidden',
      }}
    >
      <List
        role="list"
        rowCount={items.length}
        rowHeight={rowHeight}
        selectedRows={
          activeRow >= 0 && activeRow < items.length ? [activeRow] : []
        }
        onSelectedRowChanged={setActiveRow}
        shouldDisableTabFocus={true}
        rowRenderer={index => {
          const item = items[index]
          return (
            <div
              className="dialog-path-list-item"
              style={{ minWidth: 0, flex: 1, paddingInlineEnd: token.padding }}
            >
              <PathText path={typeof item === 'string' ? item : item.path} />
            </div>
          )
        }}
      />
    </div>
  )
}

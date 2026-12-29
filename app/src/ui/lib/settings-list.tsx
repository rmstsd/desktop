import * as React from 'react'
import { Button, Flex, Tooltip, Typography } from 'antd'
import { desktopToken as token } from './antd-theme'
import { List } from './list'
import { Octicon, type OcticonSymbol } from '../octicons'

interface ISettingsRow {
  readonly key: React.Key
  readonly title: string
  readonly description: React.ReactNode
  readonly avatar?: React.ReactNode
  readonly badge?: React.ReactNode
  readonly actions: ReadonlyArray<{
    readonly title: string
    readonly icon: OcticonSymbol
    readonly onClick: () => void
  }>
}

interface ISettingsListProps {
  readonly className: string
  readonly rowCount: number
  readonly maxRows?: number
  readonly getRow: (index: number) => ISettingsRow
  readonly empty: React.ReactNode
}

/** Two-line settings entries with a primary action and optional extra buttons. */
export function SettingsList({
  className,
  rowCount,
  maxRows = 6,
  getRow,
  empty,
}: ISettingsListProps) {
  const [active, setActive] = React.useState(-1)
  if (!rowCount) return <>{empty}</>

  const rowHeight = token.controlHeightSM * 2 + token.paddingXS
  const activeRow = Math.min(active, rowCount - 1)
  return (
    <div
      className={className}
      style={{
        flex: 'none',
        minWidth: 0,
        height: Math.min(rowCount, maxRows) * rowHeight,
        maxHeight: '42vh',
        overflow: 'hidden',
      }}
    >
      <List
        role="list"
        rowHeight={rowHeight}
        rowCount={rowCount}
        selectedRows={activeRow < 0 ? [] : [activeRow]}
        onSelectedRowChanged={setActive}
        onRowFocus={setActive}
        onRowClick={(index, source) => {
          if (source.kind === 'keyboard') getRow(index).actions[0]?.onClick()
        }}
        rowRenderer={index => {
          const row = getRow(index)
          return (
            <Flex
              key={row.key}
              className="settings-list-row"
              align="center"
              gap={token.marginXS}
              style={{
                flex: 1,
                minWidth: 0,
                height: '100%',
                paddingInline: token.paddingSM,
                background:
                  activeRow === index ? token.colorPrimaryBg : undefined,
              }}
            >
              {row.avatar}
              <Flex
                className="settings-list-details"
                vertical={true}
                style={{ flex: 1, minWidth: 0 }}
              >
                <Flex
                  className="settings-list-title"
                  align="center"
                  gap={token.marginXS}
                >
                  <Typography.Text ellipsis={{ tooltip: row.title }}>
                    {row.title}
                  </Typography.Text>
                  {row.badge}
                </Flex>
                <Typography.Text
                  type="secondary"
                  ellipsis={{ tooltip: row.description }}
                >
                  {row.description}
                </Typography.Text>
              </Flex>
              <Flex className="settings-list-actions" gap={token.marginXS}>
                {row.actions.map(action => (
                  <Tooltip key={action.title} title={action.title}>
                    <Button
                      icon={<Octicon symbol={action.icon} />}
                      onClick={action.onClick}
                    />
                  </Tooltip>
                ))}
              </Flex>
            </Flex>
          )
        }}
      />
    </div>
  )
}

import * as React from 'react'
import { Grid, Tabs } from 'antd'

interface ISettingsTabsProps {
  readonly activeKey: number
  readonly onChange: (key: number) => void
  readonly items: ReadonlyArray<{
    readonly key: number
    readonly label: React.ReactNode
    readonly icon: React.ReactNode
  }>
  readonly children: React.ReactNode
}

/** 设置弹窗共享的侧边导航与可滚动内容区域。 */
export function SettingsTabs({
  activeKey,
  onChange,
  items,
  children,
}: ISettingsTabsProps) {
  const screens = Grid.useBreakpoint()

  return (
    <Tabs
      activeKey={String(activeKey)}
      onChange={key => onChange(Number(key))}
      tabPlacement={screens.sm ? 'start' : 'top'}
      destroyOnHidden={true}
      style={{ height: 'min(520px, calc(100vh - 200px))', minHeight: 0 }}
      styles={{
        header: { margin: 0, flexShrink: 0 },
        body: { minWidth: 0, minHeight: 0, overflow: 'auto' },
        content: { minWidth: 0 },
      }}
      items={items.map(item => ({
        ...item,
        key: String(item.key),
        children: item.key === activeKey ? children : null,
      }))}
    />
  )
}

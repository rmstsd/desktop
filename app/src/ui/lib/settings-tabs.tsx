import * as React from 'react'
import { Grid, Tabs } from 'antd'
import { desktopToken as token } from './antd-theme'

interface ISettingsTabsProps {
  readonly compact?: boolean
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
  compact = false,
  activeKey,
  onChange,
  items,
  children,
}: ISettingsTabsProps) {
  const screens = Grid.useBreakpoint()

  return (
    <Tabs
      className="settings-navigation"
      activeKey={String(activeKey)}
      onChange={key => onChange(Number(key))}
      tabPlacement={screens.sm ? 'start' : 'top'}
      destroyOnHidden={true}
      style={{
        // 仓库设置的各页等高，给 Git 配置的自定义邮箱和提示预留空间。
        height: compact ? token.controlHeight * 9 : 520,
        maxHeight: 'calc(100vh - 200px)',
        minHeight: 0,
      }}
      styles={{
        header: {
          margin: 0,
          flexShrink: 0,
          paddingInline: screens.sm ? 0 : token.padding,
        },
        body: { height: '100%', minWidth: 0, minHeight: 0, overflow: 'auto' },
        content: { minWidth: 0, paddingInlineStart: compact ? 0 : undefined },
      }}
      items={items.map(item => ({
        ...item,
        key: String(item.key),
        children: item.key === activeKey ? children : null,
      }))}
    />
  )
}

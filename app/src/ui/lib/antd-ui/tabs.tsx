import * as React from 'react'
import { Tabs as AntTabs } from 'antd'
import classNames from 'classnames'
import type { ReactNode } from 'react'
import { findElements } from './util'

export function TabsList({ children }: { children?: ReactNode; [key: string]: any }) {
  return <>{children}</>
}

export function TabsTab({ children }: { children?: ReactNode; [key: string]: any }) {
  return <>{children}</>
}

export function TabsSeparator(props: Record<string, any>) {
  return null
}

export function Tabs(props: Record<string, any>) {
  const { selectedKey, onSelectionChange, children, ...rest } = props
  const tabElements = findElements(
    children,
    el => el.type === TabsTab
  )
  const listElements = findElements(children, el => el.type === TabsList)
  const panelChildren = React.Children.toArray(children).filter(
    child => React.isValidElement(child) && child.type !== TabsList
  )

  const items = tabElements.map(tab => ({
    key: String(tab.props.id),
    label: tab.props.children,
    children:
      tabElements.length === 1 && panelChildren.length > 0 ? (
        <>{panelChildren}</>
      ) : null,
  }))

  return (
    <AntTabs
      {...rest}
      className={classNames('tabbed-content', rest.className)}
      activeKey={selectedKey !== undefined ? String(selectedKey) : undefined}
      onChange={key => onSelectionChange?.(key)}
      items={items}
      size="small"
    />
  )
}

Tabs.List = TabsList
Tabs.Tab = TabsTab
Tabs.Separator = TabsSeparator

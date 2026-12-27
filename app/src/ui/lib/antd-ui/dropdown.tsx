import * as React from 'react'
import { Dropdown as AntDropdown } from 'antd'
import type { ReactNode } from 'react'
import { findElements } from './util'

export function DropdownPopover({ children }: { children?: ReactNode; [key: string]: any }) {
  return <>{children}</>
}

export function DropdownItem({ children }: { children?: ReactNode; [key: string]: any }) {
  return <>{children}</>
}

export function DropdownItemIndicator(props: Record<string, any>) {
  return null
}

export function DropdownMenu({ children }: { children?: ReactNode; [key: string]: any }) {
  return <>{children}</>
}

export function Dropdown(props: Record<string, any>) {
  const { children } = props
  const popoverElement = findElements(
    children,
    el => el.type === DropdownPopover
  )[0]
  const triggerElement = React.Children.toArray(children).find(
    child => React.isValidElement(child) && child.type !== DropdownPopover
  )
  const popoverElementAsAny: any = popoverElement
  const menuElement = React.isValidElement(popoverElement)
    ? findElements(popoverElementAsAny.props.children, el => el.type === DropdownMenu)[0]
    : undefined
  const menuElementAsAny: any = menuElement
  const items = React.isValidElement(menuElement)
    ? findElements(menuElementAsAny.props.children, el => el.type === DropdownItem).map(
        (item, index) => ({
          key: String((item as any).props.id ?? item.key ?? index),
          label: (item as any).props.children,
        })
      )
    : []

  const onAction = React.isValidElement(menuElement)
    ? menuElementAsAny.props.onAction
    : undefined

  if (!React.isValidElement(triggerElement)) {
    return <>{children}</>
  }

  return (
    <AntDropdown
      trigger={['click']}
      menu={{
        items,
        onClick: info => onAction?.(info.key),
      }}
    >
      {triggerElement}
    </AntDropdown>
  )
}

Dropdown.Popover = DropdownPopover
Dropdown.Menu = DropdownMenu
Dropdown.Item = DropdownItem
Dropdown.ItemIndicator = DropdownItemIndicator

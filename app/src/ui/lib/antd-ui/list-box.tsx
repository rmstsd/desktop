import * as React from 'react'
import type { ReactNode } from 'react'

export function ListBoxItem({
  children,
  id,
  textValue,
  ...rest
}: {
  children?: ReactNode
  id?: string
  textValue?: string
  [key: string]: any
}) {
  return (
    <div
      data-value={id}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        padding: '4px 8px',
        minHeight: 26,
        cursor: 'pointer',
      }}
      {...rest}
    >
      {children}
    </div>
  )
}

export function ListBoxItemIndicator(props: Record<string, any>) {
  return null
}

export function ListBoxSection({ children }: { children?: ReactNode; [key: string]: any }) {
  return <div>{children}</div>
}

export function ListBox({
  children,
  onAction,
  onSelectionChange,
  selectedKeys,
  selectionMode,
  ...rest
}: Record<string, any>) {
  return (
    <div
      role="listbox"
      style={{
        display: 'flex',
        flexDirection: 'column',
        overflow: 'auto',
      }}
      {...rest}
    >
      {children}
    </div>
  )
}

ListBox.Item = ListBoxItem
ListBox.ItemIndicator = ListBoxItemIndicator
ListBox.Section = ListBoxSection

import * as React from 'react'
import { Select as AntSelect } from 'antd'
import type { ReactNode } from 'react'
import { findElements } from './util'
import { ListBox } from './list-box'

export function SelectTrigger({ children }: { children?: ReactNode; [key: string]: any }) {
  return <>{children}</>
}

export function SelectValue(props: Record<string, any>) {
  return null
}

export function SelectIndicator(props: Record<string, any>) {
  return null
}

export function SelectPopover({ children }: { children?: ReactNode; [key: string]: any }) {
  return <>{children}</>
}

function collectOptions(children: ReactNode) {
  const itemElements = findElements(
    children,
    el => el.type === (ListBox.Item as any)
  )

  return itemElements.map(item => {
    const { id, textValue, children: itemChildren } = item.props as any
    return {
      value: id,
      label: textValue ?? itemChildren,
    }
  })
}

export function Select(props: Record<string, any>) {
  const { value, onChange, children, ...rest } = props
  const options = collectOptions(children)

  return (
    <AntSelect
      {...rest}
      value={value ?? undefined}
      onChange={onChange}
      options={options}
      size="small"
      style={{ minWidth: 120 }}
    />
  )
}

Select.Trigger = SelectTrigger
Select.Value = SelectValue
Select.Indicator = SelectIndicator
Select.Popover = SelectPopover

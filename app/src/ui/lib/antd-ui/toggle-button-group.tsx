import * as React from 'react'
import { Segmented } from 'antd'
import type { ReactNode } from 'react'
import { findElements } from './util'
import { ToggleButton as ToggleButtonComponent } from './toggle-button'

export function ToggleButtonGroup(props: Record<string, any>) {
  const { value, selectedKeys, onSelectionChange, children, className } = props
  const buttonElements = findElements(
    children,
    el => el.type === ToggleButtonComponent
  )

  const options = buttonElements.map((element, index) => {
    const { value: itemValue, children: itemChildren } = element.props as any
    return {
      value: itemValue ?? String(index),
      title: '',
      label:
        typeof itemChildren === 'function'
          ? itemChildren({ isSelected: false })
          : itemChildren,
    }
  })

  const activeValue =
    selectedKeys !== undefined
      ? Array.from(selectedKeys as Iterable<string>)[0]
      : value

  return (
    <Segmented
      className={className}
      size="small"
      options={options}
      value={activeValue}
      onChange={next => onSelectionChange?.(new Set([String(next)]))}
    />
  )
}

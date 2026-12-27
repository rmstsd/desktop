import * as React from 'react'
import { Input } from 'antd'
import type { ReactNode } from 'react'
import { findElements } from './util'

export function SearchFieldGroup({ children }: { children?: ReactNode; [key: string]: any }) {
  return <>{children}</>
}

export function SearchFieldSearchIcon(props: Record<string, any>) {
  return null
}

export function SearchFieldInput(props: Record<string, any>) {
  return <Input allowClear {...props} />
}

export function SearchFieldClearButton(props: Record<string, any>) {
  return null
}

export function SearchField(props: Record<string, any>) {
  const { value, onChange, children, className, ...rest } = props
  const inputElement = findElements(
    children,
    el => el.type === SearchFieldInput
  )[0]

  return (
    <Input
      {...(React.isValidElement(inputElement) ? (inputElement as any).props : {})}
      className={className}
      value={value}
      onChange={onChange}
      allowClear
      prefix={<span style={{ display: 'none' }} />}
    />
  )
}

SearchField.Group = SearchFieldGroup
SearchField.SearchIcon = SearchFieldSearchIcon
SearchField.Input = SearchFieldInput
SearchField.ClearButton = SearchFieldClearButton

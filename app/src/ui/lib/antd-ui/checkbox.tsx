import * as React from 'react'
import { Checkbox as AntCheckbox } from 'antd'
import type { ReactNode } from 'react'
import { findElements } from './util'

export function CheckboxContent({ children }: { children?: ReactNode; [key: string]: any }) {
  return <>{children}</>
}

export function CheckboxControl({ children }: { children?: ReactNode; [key: string]: any }) {
  return null
}

export function CheckboxIndicator(props: Record<string, any>) {
  return null
}

export function Checkbox({
  isSelected,
  isIndeterminate,
  isDisabled,
  onChange,
  children,
  ...rest
}: {
  isSelected?: boolean
  isIndeterminate?: boolean
  isDisabled?: boolean
  onChange?: (isSelected: boolean) => void
  children?: ReactNode
  [key: string]: any
}) {
  const content = findElements(children, el => el.type === CheckboxContent)[0]
  const label =
    content === undefined
      ? undefined
      : React.Children.toArray(content.props.children).filter(
          child =>
            React.isValidElement(child) && child.type !== CheckboxControl
        )

  return (
    <AntCheckbox
      checked={isSelected}
      indeterminate={isIndeterminate}
      disabled={isDisabled}
      onChange={event => onChange?.(event.target.checked)}
      {...rest}
    >
      {label}
    </AntCheckbox>
  )
}

Checkbox.Content = CheckboxContent
Checkbox.Control = CheckboxControl
Checkbox.Indicator = CheckboxIndicator

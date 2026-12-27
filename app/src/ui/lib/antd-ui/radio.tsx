import * as React from 'react'
import { Radio as AntRadio } from 'antd'
import type { ReactNode } from 'react'
import { findElements } from './util'

export function RadioContent({
  children,
  onDoubleClick,
}: {
  children?: ReactNode
  onDoubleClick?: (event: React.MouseEvent<HTMLElement>) => void
  [key: string]: any
}) {
  return <span onDoubleClick={onDoubleClick}>{children}</span>
}

export function RadioControl({ children }: { children?: ReactNode; [key: string]: any }) {
  return null
}

export function RadioIndicator(props: Record<string, any>) {
  return null
}

export function Radio({
  value,
  children,
  inputRef,
  ...rest
}: {
  value?: string
  children?: ReactNode
  inputRef?: (input: HTMLInputElement | null) => void
  [key: string]: any
}) {
  const content = findElements(children, el => el.type === RadioContent)[0]
  const label =
    content === undefined
      ? children
      : React.Children.toArray(content.props.children).filter(
          child => React.isValidElement(child) && child.type !== RadioControl
        )

  return (
    <AntRadio value={value} {...rest}>
      {label}
    </AntRadio>
  )
}

Radio.Content = RadioContent
Radio.Control = RadioControl
Radio.Indicator = RadioIndicator

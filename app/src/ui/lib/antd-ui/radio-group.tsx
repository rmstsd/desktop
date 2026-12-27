import * as React from 'react'
import { Radio } from 'antd'
import type { ReactNode } from 'react'

export function RadioGroup({
  value,
  onChange,
  children,
  ...rest
}: {
  value?: string
  onChange?: (value: string) => void
  children?: ReactNode
  [key: string]: any
}) {
  return (
    <Radio.Group
      value={value}
      onChange={event => onChange?.(event.target.value)}
      {...rest}
    >
      {children}
    </Radio.Group>
  )
}

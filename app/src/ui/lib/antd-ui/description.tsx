import * as React from 'react'
import { Typography } from 'antd'
import type { ReactNode } from 'react'

export function Description({
  children,
  id,
  ...rest
}: {
  children?: ReactNode
  id?: string
  [key: string]: any
}) {
  return (
    <Typography.Text
      id={id}
      type="secondary"
      {...rest}
      style={{ fontSize: 12, ...rest.style }}
    >
      {children}
    </Typography.Text>
  )
}

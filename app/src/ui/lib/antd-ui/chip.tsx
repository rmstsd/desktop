import * as React from 'react'
import { Tag } from 'antd'
import type { ReactNode } from 'react'

export function Chip(props: Record<string, any>) {
  const { children, render, variant, color, size, ...rest } = props
  if (render !== undefined) {
    return <>{render({ children })}</>
  }
  return <Tag {...rest}>{children}</Tag>
}

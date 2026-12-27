import * as React from 'react'
import { Card as AntCard } from 'antd'
import type { ReactNode } from 'react'

export function Card(props: Record<string, any>) {
  const { children, render, ...rest } = props
  if (render !== undefined) {
    return <>{render({ ...rest, children })}</>
  }
  return (
    <AntCard {...rest} styles={{ body: { padding: 12 } }}>
      {children}
    </AntCard>
  )
}

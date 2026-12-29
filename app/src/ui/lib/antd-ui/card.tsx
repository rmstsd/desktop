import * as React from 'react'
import { Card as AntCard } from 'antd'
import classNames from 'classnames'
import type { ReactNode } from 'react'

export function Card(props: Record<string, any>) {
  const { children, render, ...rest } = props
  if (render !== undefined) {
    return <>{render({ ...rest, children })}</>
  }
  return (
    <AntCard
      {...rest}
      className={classNames('content-card', rest.className)}
      styles={{ body: { padding: 12 } }}
    >
      {children}
    </AntCard>
  )
}

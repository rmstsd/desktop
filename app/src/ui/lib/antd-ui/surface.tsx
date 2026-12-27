import * as React from 'react'
import type { ReactNode } from 'react'

export function Surface(props: Record<string, any>) {
  const { render, children, ...rest } = props
  if (render !== undefined) {
    return <>{render({ ...rest, children })}</>
  }
  return <div {...rest}>{children}</div>
}

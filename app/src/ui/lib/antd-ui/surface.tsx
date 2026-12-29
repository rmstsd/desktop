import * as React from 'react'
import classNames from 'classnames'
import type { ReactNode } from 'react'

export function Surface(props: Record<string, any>) {
  const { render, children, ...rest } = props
  if (render !== undefined) {
    return <>{render({ ...rest, children })}</>
  }
  return (
    <div {...rest} className={classNames('content-surface', rest.className)}>
      {children}
    </div>
  )
}

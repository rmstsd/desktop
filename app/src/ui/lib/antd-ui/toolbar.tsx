import * as React from 'react'
import classNames from 'classnames'
import type { ReactNode } from 'react'

export function Toolbar(props: Record<string, any>) {
  const { render, children, ...rest } = props
  if (render !== undefined) {
    return <>{render({ ...rest, children })}</>
  }
  return (
    <div
      style={{ display: 'flex', alignItems: 'center', gap: 4 }}
      {...rest}
      className={classNames('action-toolbar', rest.className)}
    >
      {children}
    </div>
  )
}

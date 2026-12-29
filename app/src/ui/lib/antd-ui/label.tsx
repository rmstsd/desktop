import * as React from 'react'
import { desktopToken as token } from '../antd-theme'
import type { ReactNode } from 'react'

export function Label({
  children,
  htmlFor,
  id,
  ...rest
}: {
  children?: ReactNode
  htmlFor?: string
  id?: string
  [key: string]: any
}) {
  return (
    <label
      htmlFor={htmlFor}
      id={id}
      {...rest}
      style={{ fontWeight: 500, color: token.colorText, ...rest.style }}
    >
      {children}
    </label>
  )
}

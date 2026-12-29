import * as React from 'react'
import classNames from 'classnames'
import { desktopToken as token } from '../antd-theme'
import type { ReactNode } from 'react'

export function Header({ children, ...rest }: { children?: ReactNode; [key: string]: any }) {
  return (
    <div
      className={classNames('section-heading', rest.className)}
      style={{
        padding: `${token.paddingXXS}px ${token.paddingXS}px`,
        fontWeight: token.fontWeightStrong,
        fontSize: token.fontSize,
        color: token.colorTextSecondary,
      }}
    >
      {children}
    </div>
  )
}

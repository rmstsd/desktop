import * as React from 'react'
import type { ReactNode } from 'react'

export function Avatar({ children, ...rest }: { children?: ReactNode; [key: string]: any }) {
  return (
    <span
      className={rest.className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 20,
        height: 20,
        borderRadius: '50%',
        overflow: 'hidden',
        flex: 'none',
      }}
    >
      {children}
    </span>
  )
}

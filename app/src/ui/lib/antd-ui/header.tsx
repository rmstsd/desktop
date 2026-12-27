import * as React from 'react'
import type { ReactNode } from 'react'

export function Header({ children, ...rest }: { children?: ReactNode; [key: string]: any }) {
  return (
    <div
      className={rest.className}
      style={{
        padding: '4px 8px',
        fontWeight: 600,
        fontSize: 12,
        color: '#59636e',
      }}
    >
      {children}
    </div>
  )
}

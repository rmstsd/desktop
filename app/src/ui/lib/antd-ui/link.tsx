import * as React from 'react'
import { Typography } from 'antd'
import type { ReactNode } from 'react'

export function Link({
  href,
  onClick,
  children,
  className,
  ...rest
}: {
  href?: string
  onClick?: (event: React.MouseEvent<HTMLElement>) => void
  children?: ReactNode
  className?: string
  [key: string]: any
}) {
  return (
    <Typography.Link href={href} onClick={onClick} {...rest}>
      {children}
    </Typography.Link>
  )
}

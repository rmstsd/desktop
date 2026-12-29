import { Flex } from 'antd'
import { desktopToken as token } from '../antd-theme'
import type { ReactNode } from 'react'

export function ButtonGroup({
  children,
}: {
  children?: ReactNode
  [key: string]: any
}) {
  return (
    <Flex
      className="action-button-group"
      wrap={true}
      gap={token.marginXS}
      justify="end"
    >
      {children}
    </Flex>
  )
}

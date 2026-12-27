import * as React from 'react'
import { Space } from 'antd'
import type { ReactNode } from 'react'

export function ButtonGroup({ children }: { children?: ReactNode; [key: string]: any }) {
  return <Space.Compact block>{children}</Space.Compact>
}

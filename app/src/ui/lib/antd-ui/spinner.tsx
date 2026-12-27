import * as React from 'react'
import { Spin } from 'antd'

export function Spinner({ size }: { size?: string | number; [key: string]: any }) {
  return <Spin size={size === 'sm' ? 'small' : size === 'lg' ? 'large' : 'default'} />
}

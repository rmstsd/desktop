import * as React from 'react'
import { Alert as AntAlert } from 'antd'
import type { ReactNode } from 'react'
import { findElements } from './util'

export function AlertContent({ children }: { children?: ReactNode; [key: string]: any }) {
  return <>{children}</>
}

export function Alert({
  status,
  children,
  className,
  ...rest
}: {
  status?: string
  children?: ReactNode
  className?: string
  [key: string]: any
}) {
  const contentElements = findElements(
    children,
    el => el.type === AlertContent
  )
  const description =
    contentElements.length > 0
      ? contentElements[0].props.children
      : children

  const type =
    status === 'danger'
      ? 'error'
      : status === 'warning'
      ? 'warning'
      : status === 'success'
      ? 'success'
      : 'info'

  return <AntAlert type={type} showIcon description={description} />
}

Alert.Content = AlertContent

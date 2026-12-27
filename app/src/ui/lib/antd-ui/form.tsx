import * as React from 'react'
import { Form as AntForm } from 'antd'
import type { ReactNode } from 'react'

export function Form({
  children,
  onSubmit,
  onReset,
  ...rest
}: {
  children?: ReactNode
  onSubmit?: (event: any) => void
  onReset?: (event: any) => void
  [key: string]: any
}) {
  const handleFinish = (values: any) => {
    onSubmit?.({
      defaultPrevented: false,
      preventDefault() {},
      stopPropagation() {},
      values,
    })
  }

  return (
    <AntForm
      layout="vertical"
      onFinish={handleFinish}
      onReset={onReset}
      {...rest}
    >
      {children}
    </AntForm>
  )
}

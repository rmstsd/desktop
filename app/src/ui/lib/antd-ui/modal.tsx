import * as React from 'react'
import { Typography } from 'antd'
import type { ReactNode } from 'react'

const headerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '12px 16px',
  borderBottom: '1px solid #d8dee4',
}

const bodyStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 12,
  padding: 16,
  overflow: 'auto',
}

const footerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'flex-end',
  gap: 8,
  padding: '12px 16px',
  borderTop: '1px solid #d8dee4',
}

function ModalHeader({ children, ...rest }: { children?: ReactNode; [key: string]: any }) {
  return (
    <div {...rest} style={{ ...headerStyle, ...rest.style }}>
      {children}
    </div>
  )
}

function ModalHeading({
  id,
  children,
}: {
  id?: string
  level?: number
  children?: ReactNode
  [key: string]: any
}) {
  return (
    <Typography.Title
      id={id}
      level={4}
      style={{ margin: 0, flex: '1 1 auto', fontSize: 14, fontWeight: 600 }}
    >
      {children}
    </Typography.Title>
  )
}

function ModalBody({ children, ...rest }: { children?: ReactNode; [key: string]: any }) {
  return (
    <div {...rest} style={{ ...bodyStyle, ...rest.style }}>
      {children}
    </div>
  )
}

function ModalFooter({ children, ...rest }: { children?: ReactNode; [key: string]: any }) {
  return (
    <div {...rest} style={{ ...footerStyle, ...rest.style }}>
      {children}
    </div>
  )
}

/** 对话框内部结构，对话框本体由 ModalHost 的 antd Modal 承担 */
export const Modal = {
  Header: ModalHeader,
  Heading: ModalHeading,
  Body: ModalBody,
  Footer: ModalFooter,
}

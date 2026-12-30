import * as React from 'react'
import { Flex, Typography } from 'antd'
import classNames from 'classnames'
import { desktopToken as token } from '../antd-theme'
import type { ReactNode } from 'react'

const headerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: token.marginXS,
  padding: `${token.paddingSM}px ${token.paddingLG}px`,
  background: token.colorBgElevated,
}

const bodyStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: token.marginSM,
  padding: token.paddingLG,
  paddingTop: token.paddingXS,
  overflow: 'auto',
}

const footerStyle: React.CSSProperties = {
  padding: `${token.paddingSM}px ${token.paddingLG}px`,
  background: token.colorBgLayout,
  borderTop: `${token.lineWidth}px solid ${token.colorBorderSecondary}`,
}

function ModalHeader({
  children,
  ...rest
}: {
  children?: ReactNode
  [key: string]: any
}) {
  return (
    <div
      {...rest}
      className={classNames('modal-header', rest.className)}
      style={{ ...headerStyle, ...rest.style }}
    >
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
      style={{
        margin: 0,
        flex: '1 1 auto',
        fontSize: token.fontSizeHeading5,
        fontWeight: token.fontWeightStrong,
      }}
    >
      {children}
    </Typography.Title>
  )
}

function ModalBody({
  children,
  ...rest
}: {
  children?: ReactNode
  [key: string]: any
}) {
  return (
    <div
      {...rest}
      className={classNames('modal-body', rest.className)}
      style={{ ...bodyStyle, ...rest.style }}
    >
      {children}
    </div>
  )
}

function ModalFooter({
  children,
  ...rest
}: {
  children?: ReactNode
  [key: string]: any
}) {
  return (
    <Flex
      {...rest}
      className={classNames('modal-footer', rest.className)}
      align="center"
      justify="end"
      wrap={true}
      gap={token.marginXS}
      style={{ ...footerStyle, ...rest.style }}
    >
      {children}
    </Flex>
  )
}

/** 对话框内部结构，对话框本体由 ModalHost 的 antd Modal 承担 */
export const Modal = {
  Header: ModalHeader,
  Heading: ModalHeading,
  Body: ModalBody,
  Footer: ModalFooter,
}

import * as React from 'react'
import { Popover as AntPopover, Typography } from 'antd'
import type { ReactNode } from 'react'
import { findElements } from './util'

function mapPlacement(placement?: string) {
  switch (placement) {
    case 'bottom start':
    case 'bottom left':
      return 'bottomLeft'
    case 'bottom end':
    case 'bottom right':
      return 'bottomRight'
    case 'top start':
    case 'top left':
      return 'topLeft'
    case 'top end':
    case 'top right':
      return 'topRight'
    case 'right':
      return 'right'
    case 'left':
      return 'left'
    case 'bottom':
      return 'bottom'
    default:
      return 'top'
  }
}

export function PopoverContent({ children }: { children?: ReactNode; [key: string]: any }) {
  return <>{children}</>
}

export function PopoverDialog({
  children,
}: {
  children?: ReactNode
  [key: string]: any
}) {
  return (
    <div
      className="popover-dialog"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        padding: 12,
        minWidth: 200,
      }}
    >
      {children}
    </div>
  )
}

export function PopoverArrow(props: Record<string, any>) {
  return null
}

export function PopoverHeading({ children }: { children?: ReactNode; [key: string]: any }) {
  return (
    <Typography.Text strong style={{ fontSize: 13 }}>
      {children}
    </Typography.Text>
  )
}

export function Popover(props: Record<string, any>) {
  const { isOpen, onOpenChange, children } = props
  const contentElement = findElements(
    children,
    el => el.type === PopoverContent
  )[0]
  const triggerElement = React.Children.toArray(children).find(
    child => React.isValidElement(child) && child.type !== PopoverContent
  )
  const contentElementAsAny: any = contentElement

  if (
    !React.isValidElement(contentElement) ||
    !React.isValidElement(triggerElement)
  ) {
    return <>{children}</>
  }

  return (
    <AntPopover
      content={contentElementAsAny.props.children}
      placement={mapPlacement(contentElementAsAny.props.placement)}
      open={isOpen}
      onOpenChange={onOpenChange}
      trigger="click"
    >
      {triggerElement}
    </AntPopover>
  )
}

Popover.Content = PopoverContent
Popover.Dialog = PopoverDialog
Popover.Arrow = PopoverArrow
Popover.Heading = PopoverHeading
Popover.Head = PopoverHeading

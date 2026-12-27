import * as React from 'react'
import { Tooltip as AntTooltip } from 'antd'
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

function renderTrigger(props: Record<string, any>) {
  if (props.render !== undefined) {
    const { render, ...rest } = props
    return render(rest)
  }
  return props.children
}

export function TooltipTrigger(props: Record<string, any>) {
  return <>{renderTrigger(props)}</>
}

export function TooltipContent({ children }: { children?: ReactNode; [key: string]: any }) {
  return <>{children}</>
}

export function Tooltip(props: Record<string, any>) {
  const { delay, isDisabled, isOpen, onOpenChange, children } = props
  const contentElement = findElements(
    children,
    el => el.type === TooltipContent
  )[0]
  const triggerElement =
    findElements(children, el => el.type === TooltipTrigger)[0] ??
    React.Children.toArray(children).find(
      child => React.isValidElement(child) && child.type !== TooltipContent
    )

  const contentElementAsAny: any = contentElement
  const triggerElementAsAny: any = triggerElement

  if (
    !React.isValidElement(contentElement) ||
    !React.isValidElement(triggerElement)
  ) {
    return <>{children}</>
  }

  const triggerNode =
    triggerElement.type === TooltipTrigger
      ? renderTrigger(triggerElementAsAny.props)
      : triggerElement

  if (isDisabled) {
    return <>{triggerNode}</>
  }

  return (
    <AntTooltip
      title={contentElementAsAny.props.children}
      placement={mapPlacement(contentElementAsAny.props.placement)}
      open={isOpen}
      onOpenChange={onOpenChange}
      mouseEnterDelay={(delay ?? 400) / 1000}
    >
      {React.isValidElement(triggerNode) ? (
        triggerNode
      ) : (
        <span>{triggerNode}</span>
      )}
    </AntTooltip>
  )
}

Tooltip.Trigger = TooltipTrigger
Tooltip.Content = TooltipContent

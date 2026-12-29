import * as React from 'react'
import { Typography } from 'antd'
import classNames from 'classnames'
import type { ReactNode } from 'react'
import { findElements } from './util'

export function DisclosureHeading({ children }: { children?: ReactNode; [key: string]: any }) {
  return <>{children}</>
}

export function DisclosureTrigger({ children }: { children?: ReactNode; [key: string]: any }) {
  return <>{children}</>
}

export function DisclosureIndicator() {
  return null
}

export function DisclosureContent({ children }: { children?: ReactNode; [key: string]: any }) {
  return <>{children}</>
}

export function Disclosure(props: Record<string, any>) {
  const { isExpanded, defaultExpanded, onExpandedChange, children, ...rest } = props
  const [expandedState, setExpandedState] = React.useState(
    defaultExpanded ?? false
  )
  const expanded = isExpanded ?? expandedState

  const triggerElement = findElements(
    children,
    el => el.type === DisclosureTrigger
  )[0]
  const contentElement = findElements(
    children,
    el => el.type === DisclosureContent
  )[0]
  const headingElement = findElements(
    children,
    el => el.type === DisclosureHeading
  )[0]

  const triggerElementAsAny: any = triggerElement
  const contentElementAsAny: any = contentElement
  const headingElementAsAny: any = headingElement

  const toggle = () => {
    if (isExpanded === undefined) {
      setExpandedState(!expanded)
    }
    onExpandedChange?.(!expanded)
  }

  const trigger = React.isValidElement(triggerElement) ? (
    <button
      type="button"
      onClick={toggle}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        padding: 0,
        border: 'none',
        background: 'transparent',
        color: 'inherit',
        font: 'inherit',
        cursor: 'pointer',
      }}
    >
      <Typography.Text>{triggerElementAsAny.props.children}</Typography.Text>
    </button>
  ) : (
    React.isValidElement(headingElement) ? (
      <>{headingElementAsAny.props.children}</>
    ) : null
  )

  return (
    <div className={classNames('disclosure-panel', rest.className)}>
      {trigger}
      {expanded && React.isValidElement(contentElement) ? (
        <div className="disclosure-content">
          {contentElementAsAny.props.children}
        </div>
      ) : null}
    </div>
  )
}

Disclosure.Heading = DisclosureHeading
Disclosure.Trigger = DisclosureTrigger
Disclosure.Indicator = DisclosureIndicator
Disclosure.Content = DisclosureContent

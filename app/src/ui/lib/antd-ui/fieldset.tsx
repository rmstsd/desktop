import * as React from 'react'
import { desktopToken as token } from '../antd-theme'
import type { ReactNode } from 'react'

export function FieldsetLegend({
  id,
  children,
}: {
  id?: string
  children?: ReactNode
  [key: string]: any
}) {
  return (
    <legend
      id={id}
      style={{
        padding: 0,
        marginBottom: token.marginXS,
        fontWeight: token.fontWeightStrong,
        fontSize: token.fontSize,
        color: token.colorTextSecondary,
      }}
    >
      {children}
    </legend>
  )
}

export function Fieldset({
  children,
  render,
  disabled,
  ...rest
}: {
  children?: ReactNode
  render?: (props: any) => ReactNode
  disabled?: boolean
  [key: string]: any
}) {
  const style: React.CSSProperties = {
    border: 'none',
    margin: 0,
    padding: 0,
    minWidth: 0,
  }

  if (render !== undefined) {
    return <>{render({ ...rest, disabled, style, children })}</>
  }

  return (
    <fieldset {...rest} disabled={disabled} style={style}>
      {children}
    </fieldset>
  )
}

Fieldset.Legend = FieldsetLegend

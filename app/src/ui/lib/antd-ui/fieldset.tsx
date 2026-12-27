import * as React from 'react'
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
        marginBottom: 8,
        fontWeight: 600,
        fontSize: 12,
        color: '#59636e',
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

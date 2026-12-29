import * as React from 'react'
import type { ReactNode } from 'react'
import { TextFieldContext } from './text-field-context'

export function TextField({
  children,
  value,
  onChange,
  isInvalid,
  isDisabled,
}: {
  children?: ReactNode
  value?: string
  onChange?: (value: string) => void
  isInvalid?: boolean
  isDisabled?: boolean
  [key: string]: any
}) {
  const context = React.useMemo(
    () => ({ value, onChange, invalid: isInvalid, disabled: isDisabled }),
    [value, onChange, isInvalid, isDisabled]
  )

  return (
    <TextFieldContext.Provider value={context}>
      <div
        className="text-field-group"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 4,
          minWidth: 0,
          flex: '1 1 auto',
        }}
      >
        {children}
      </div>
    </TextFieldContext.Provider>
  )
}

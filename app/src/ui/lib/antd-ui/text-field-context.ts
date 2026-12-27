import * as React from 'react'

export interface TextFieldContextValue {
  readonly value?: string
  readonly onChange?: (value: string) => void
  readonly invalid?: boolean
  readonly disabled?: boolean
}

export const TextFieldContext = React.createContext<TextFieldContextValue | null>(null)

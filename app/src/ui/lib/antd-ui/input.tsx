import * as React from 'react'
import { Input as AntInput } from 'antd'
import { TextFieldContext } from './text-field-context'
import { setRef } from './util'

/** antd 的 ref 是包装对象，桌面代码需要真实的 input 元素 */
function nativeInput(instance: any): HTMLInputElement | null {
  if (!instance) {
    return null
  }
  if (instance instanceof HTMLInputElement) {
    return instance
  }
  return instance.input ?? null
}

export function Input(props: Record<string, any>) {
  const context = React.useContext(TextFieldContext)
  const { value, onChange, ref, ...rest } = props

  const lastElement = React.useRef<HTMLInputElement | null>(null)
  const handleRef = React.useCallback(
    (instance: any) => {
      const element = nativeInput(instance)
      if (element === null || lastElement.current === element) {
        return
      }
      lastElement.current = element
      setRef(ref, element)
    },
    [ref]
  )

  if (context === null) {
    return (
      <AntInput {...rest} ref={handleRef} value={value} onChange={onChange} />
    )
  }

  return (
    <AntInput
      {...rest}
      ref={handleRef}
      value={value ?? context.value}
      status={context.invalid ? 'error' : rest.status}
      disabled={rest.disabled ?? context.disabled}
      onChange={
        onChange ??
        ((event: React.ChangeEvent<HTMLInputElement>) =>
          context.onChange?.(event.target.value))
      }
    />
  )
}

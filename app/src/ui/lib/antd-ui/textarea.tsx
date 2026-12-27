import * as React from 'react'
import { Input } from 'antd'
import { TextFieldContext } from './text-field-context'
import { setRef } from './util'

/** antd 的 TextArea ref 是包装对象，桌面代码需要真实的 textarea 元素 */
function nativeTextArea(instance: any): HTMLTextAreaElement | null {
  if (!instance) {
    return null
  }
  if (instance instanceof HTMLTextAreaElement) {
    return instance
  }
  return (
    instance.resizableTextArea?.textArea ?? instance.textArea ?? instance.input ?? null
  )
}

export function TextArea(props: Record<string, any>) {
  const context = React.useContext(TextFieldContext)
  const { value, onChange, rows, ref, ...rest } = props

  const lastElement = React.useRef<HTMLTextAreaElement | null>(null)
  const handleRef = React.useCallback(
    (instance: any) => {
      const element = nativeTextArea(instance)
      if (element === null || lastElement.current === element) {
        return
      }
      lastElement.current = element
      setRef(ref, element)
    },
    [ref]
  )

  return (
    <Input.TextArea
      {...rest}
      ref={handleRef}
      rows={rows ?? 3}
      value={value ?? context?.value}
      disabled={rest.disabled ?? context?.disabled}
      onChange={
        onChange ??
        (context
          ? (event: React.ChangeEvent<HTMLTextAreaElement>) =>
              context.onChange?.(event.target.value)
          : undefined)
      }
    />
  )
}

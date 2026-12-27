import * as React from 'react'

/** 合并多个 ref 到一个回调 ref */
export function mergeRefs<T>(
  ...refs: Array<React.Ref<T> | undefined | null>
): React.RefCallback<T> {
  return value => {
    for (const ref of refs) {
      if (typeof ref === 'function') {
        ref(value)
      } else if (ref !== null && ref !== undefined) {
        ;(ref as React.MutableRefObject<T | null>).current = value
      }
    }
  }
}

/** 合并多个 props 对象，事件处理器按顺序链式调用 */
export function mergeProps<T extends Record<string, any>>(
  ...propsList: Array<T | undefined | null>
): T {
  const result: Record<string, any> = {}
  for (const props of propsList) {
    if (props === null || props === undefined) {
      continue
    }
    for (const [key, value] of Object.entries(props)) {
      const existing = result[key]
      if (
        typeof existing === 'function' &&
        typeof value === 'function' &&
        /^on[A-Z]/.test(key)
      ) {
        result[key] = (...args: any[]) => {
          existing(...args)
          value(...args)
        }
      } else if (
        key === 'className' &&
        typeof existing === 'string' &&
        typeof value === 'string'
      ) {
        result[key] = `${existing} ${value}`
      } else {
        result[key] = value
      }
    }
  }
  return result as T
}

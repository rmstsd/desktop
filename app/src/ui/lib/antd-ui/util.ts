import * as React from 'react'
import type { ReactNode } from 'react'

/** 在 React 元素树中查找满足条件的元素（会递归进入 children） */
export function findElements(
  children: ReactNode,
  predicate: (el: React.ReactElement) => boolean
): any[] {
  const out: React.ReactElement[] = []
  const visit = (node: ReactNode) => {
    React.Children.forEach(node, child => {
      if (!React.isValidElement(child)) {
        return
      }
      if (predicate(child)) {
        out.push(child)
        return
      }
      const nested = (child.props as any)?.children
      if (nested !== undefined) {
        visit(nested)
      }
    })
  }
  visit(children)
  return out
}

/** antd 控件不接收 HeroUI 的专属属性，避免透传到 DOM */
export function dropProps(props: Record<string, any>, keys: string[]) {
  const out: Record<string, any> = { ...props }
  for (const key of keys) {
    delete out[key]
  }
  return out
}

/** 把值写入回调 ref 或对象 ref */
export function setRef<T>(ref: any, value: T | null) {
  if (typeof ref === 'function') {
    ref(value)
  } else if (ref !== null && ref !== undefined && typeof ref === 'object') {
    ref.current = value
  }
}

/** 历史遗留的类名不再生效，统一交给 antd 控件样式与主题 token */
export function withoutClassName(props: Record<string, any>) {
  const { className, ...rest } = props
  return rest
}

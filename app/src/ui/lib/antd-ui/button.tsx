import * as React from 'react'
import { Button as AntButton } from 'antd'
import type { ReactNode } from 'react'

const heroOnlyProps = [
  'isDisabled',
  'isPressed',
  'isPending',
  'isIconOnly',
  'excludeFromTabOrder',
  'fullWidth',
  'onPress',
  'onPressStart',
  'onPressEnd',
  'onPressChange',
  'onPressUp',
  'render',
  'slot',
  'radius',
  'size',
  'variant',
]

export interface ButtonProps {
  variant?: string
  size?: string | number
  isDisabled?: boolean
  onPress?: (event: any) => void
  render?: (props: any) => ReactNode
  className?: string
  children?: ReactNode
  [key: string]: any
}

/** HeroUI Button 的 antd 实现：primary / secondary / ghost / danger */
export function Button(props: ButtonProps) {
  const {
    variant,
    size,
    isDisabled,
    onPress,
    onClick,
    render,
    type,
    children,
    ...rest
  } = props

  const handleClick =
    onPress !== undefined && onClick !== undefined
      ? (event: any) => {
          onClick(event)
          onPress(event)
        }
      : onPress ?? onClick

  const cleanProps = dropProps(rest, heroOnlyProps)

  if (render !== undefined) {
    return (
      <>
        {render({
          ...cleanProps,
          onClick: handleClick,
          disabled: isDisabled,
          type,
          children,
        })}
      </>
    )
  }

  const antType: any =
    variant === 'primary'
      ? 'primary'
      : variant === 'ghost'
      ? 'text'
      : variant === 'link'
      ? 'link'
      : 'default'

  return (
    <AntButton
      {...cleanProps}
      type={antType}
      danger={variant === 'danger'}
      size={size === 'sm' ? 'small' : size === 'lg' ? 'large' : 'middle'}
      htmlType={type === 'submit' || type === 'reset' ? type : 'button'}
      disabled={isDisabled ?? cleanProps.disabled}
      autoInsertSpace={false}
      onClick={handleClick}
    >
      {children}
    </AntButton>
  )
}

function dropProps(props: Record<string, any>, keys: string[]) {
  const out: Record<string, any> = { ...props }
  for (const key of keys) {
    delete out[key]
  }
  return out
}

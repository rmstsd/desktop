import * as React from 'react'
import { Button } from 'antd'
import type { ReactNode } from 'react'

export function ToggleButton(props: Record<string, any>) {
  const { isSelected, defaultSelected, onChange, onPress, children, ...rest } =
    props
  const [selectedState, setSelectedState] = React.useState(
    defaultSelected ?? false
  )
  const selected = isSelected ?? selectedState

  const handleClick = (event: any) => {
    const next = !selected
    if (isSelected === undefined) {
      setSelectedState(next)
    }
    onChange?.(next)
    onPress?.(event)
  }

  const content =
    typeof children === 'function'
      ? children({ isSelected: selected })
      : children

  return (
    <Button
      {...rest}
      type={selected ? 'primary' : 'default'}
      size="small"
      onClick={handleClick}
    >
      {content}
    </Button>
  )
}

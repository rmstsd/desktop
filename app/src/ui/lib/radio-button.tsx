import * as React from 'react'
import { Radio } from '@heroui/react/radio'
import { RadioGroup } from '@heroui/react/radio-group'
import { Label } from '@heroui/react/label'
import { Description } from '@heroui/react/description'

interface IRadioButtonProps<T> {
  readonly value: T
  readonly label?: React.ReactNode
  readonly children?: React.ReactNode
  readonly description?: React.ReactNode
  readonly autoFocus?: boolean
  readonly checked?: boolean
  readonly tabIndex?: number
  readonly onSelected?: (value: T) => void
  readonly onDoubleClick?: (
    key: T,
    event: React.MouseEvent<HTMLLabelElement>
  ) => void
}

export function RadioButton<T extends React.Key>(props: IRadioButtonProps<T>) {
  const value = String(props.value)
  const option = (
    <Radio
      value={value}
      autoFocus={props.autoFocus}
      className="radio-button-component"
      inputRef={input => {
        if (input && props.tabIndex !== undefined) {
          input.tabIndex = props.tabIndex
        }
      }}
    >
      <Radio.Content
        onDoubleClick={event => props.onDoubleClick?.(props.value, event)}
      >
        <Radio.Control>
          <Radio.Indicator />
        </Radio.Control>
        <Label>{props.label ?? props.children}</Label>
      </Radio.Content>
      {props.description && (
        <Description className="radio-button-description">
          {props.description}
        </Description>
      )}
    </Radio>
  )

  if (props.checked === undefined) {
    return option
  }

  return (
    <RadioGroup
      value={props.checked ? value : null}
      onChange={() => props.onSelected?.(props.value)}
    >
      {option}
    </RadioGroup>
  )
}

import * as React from 'react'
import { Select as HeroSelect } from '@heroui/react/select'
import { ListBox } from '@heroui/react/list-box'
import { Header } from '@heroui/react/header'
import { Label } from '@heroui/react/label'
import classNames from 'classnames'

interface ISelectItemProps {
  readonly value: string | number
  readonly children: React.ReactNode
  readonly disabled?: boolean
}

export function SelectItem({ value, children, disabled }: ISelectItemProps) {
  const text = React.Children.toArray(children).join('').trim()
  return (
    <ListBox.Item id={String(value)} textValue={text} isDisabled={disabled}>
      {text}
      <ListBox.ItemIndicator />
    </ListBox.Item>
  )
}

export function SelectSection(props: {
  readonly label: string
  readonly children: React.ReactNode
}) {
  return (
    <ListBox.Section>
      <Header>{props.label}</Header>
      {props.children}
    </ListBox.Section>
  )
}

interface ISelectProps {
  readonly children: React.ReactNode
  readonly label: string
  readonly hideLabel?: boolean
  readonly className?: string
  readonly value?: string
  readonly disabled?: boolean
  readonly onChange: (value: string) => void
}

export function Select({
  label,
  hideLabel,
  value,
  disabled,
  className,
  onChange,
  children,
}: ISelectProps) {
  // Chromium's modal top layer hides overlays mounted directly on document.body.
  const [host, setHost] = React.useState<HTMLDialogElement>()
  const onRef = React.useCallback((element: HTMLDivElement | null) => {
    if (element) {
      setHost(element.closest('dialog') ?? undefined)
    }
  }, [])

  return (
    <HeroSelect
      ref={onRef}
      className={classNames('select-component', className)}
      value={value ?? null}
      isDisabled={disabled}
      onChange={key => {
        if (key !== null) {
          onChange(String(key))
        }
      }}
    >
      <Label className={hideLabel ? 'sr-only' : undefined}>{label}</Label>
      <HeroSelect.Trigger>
        <HeroSelect.Value />
        <HeroSelect.Indicator />
      </HeroSelect.Trigger>
      <HeroSelect.Popover UNSTABLE_portalContainer={host}>
        <ListBox>{children}</ListBox>
      </HeroSelect.Popover>
    </HeroSelect>
  )
}

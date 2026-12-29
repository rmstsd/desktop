import { Button, Flex, Grid, type ButtonProps } from 'antd'
import classNames from 'classnames'
import * as React from 'react'

interface IActionButtonProps extends Omit<ButtonProps, 'icon'> {
  readonly label: string
  readonly icon: React.ReactNode
  readonly compact?: boolean
}

/** Compact toolbar action with the icon above its label on wide windows. */
export function ActionButton({
  label,
  icon,
  compact: compactProp,
  children,
  title,
  className,
  ...props
}: IActionButtonProps) {
  const screens = Grid.useBreakpoint()
  const compact = compactProp ?? !screens.lg
  return (
    <Button
      {...props}
      type="text"
      title={title ?? (compact ? label : undefined)}
      className={classNames('toolbar-action-button', className, {
        compact,
        narrow: compact && !screens.sm,
      })}
    >
      <Flex
        className="toolbar-action-label"
        vertical={!compact}
        align="center"
        justify="center"
      >
        {icon}
        {!compact && <span className="toolbar-action-text">{label}</span>}
      </Flex>
      {children}
    </Button>
  )
}

export function RepositoryIndicator({
  name,
  branch,
}: {
  name: string
  branch: string
}) {
  const screens = Grid.useBreakpoint()
  if (!screens.md) return null
  const compact = !screens.lg
  return (
    <Flex
      className={classNames('toolbar-repository-indicator', { compact })}
      vertical={!compact}
      align="center"
      justify="center"
      title={`${name} · ${branch}`}
    >
      <span className="toolbar-repository-name">{name}</span>
      {compact && <span className="toolbar-repository-separator">·</span>}
      <span className="toolbar-branch-name">{branch}</span>
    </Flex>
  )
}

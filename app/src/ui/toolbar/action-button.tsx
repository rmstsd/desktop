import { Button, Flex, type ButtonProps } from 'antd'
import classNames from 'classnames'
import * as React from 'react'

interface IActionButtonProps extends Omit<ButtonProps, 'icon'> {
  readonly label: string
  readonly icon: React.ReactNode
}

/** Toolbar action with the icon above its label. */
export function ActionButton({
  label,
  icon,
  children,
  className,
  ...props
}: IActionButtonProps) {
  return (
    <Button
      {...props}
      type="text"
      className={classNames('toolbar-action-button', className)}
    >
      <Flex
        className="toolbar-action-label"
        vertical={true}
        align="center"
        justify="center"
      >
        {icon}
        <span className="toolbar-action-text">{label}</span>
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
  return (
    <Flex
      className="toolbar-repository-indicator"
      vertical={true}
      align="center"
      justify="center"
      title={`${name} · ${branch}`}
    >
      <span className="toolbar-repository-name">{name}</span>
      <span className="toolbar-branch-name">{branch}</span>
    </Flex>
  )
}

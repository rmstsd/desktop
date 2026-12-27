import { Button, Flex, Grid, type ButtonProps } from 'antd'
import * as React from 'react'
import { desktopToken as token } from '../lib/antd-theme'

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
  style,
  ...props
}: IActionButtonProps) {
  const screens = Grid.useBreakpoint()
  const compact = compactProp ?? !screens.lg
  return (
    <Button
      {...props}
      type="text"
      title={compact ? label : undefined}
      style={{
        height: compact
          ? token.controlHeightSM
          : token.controlHeightLG + token.paddingXS,
        padding: token.paddingXXS,
        minWidth: token.controlHeightSM,
        ...style,
      }}
    >
      <Flex
        vertical={!compact}
        align="center"
        justify="center"
        gap={token.marginXXS}
      >
        {icon}
        {!compact && (
          <span
            style={{
              fontSize: token.fontSizeSM,
              lineHeight: token.lineHeightSM,
            }}
          >
            {label}
          </span>
        )}
      </Flex>
      {children}
    </Button>
  )
}

export function RepositoryIndicator({
  name,
  branch,
  onClick,
}: {
  name: string
  branch: string
  onClick: () => void
}) {
  const screens = Grid.useBreakpoint()
  if (!screens.md) return null
  return (
    <Button
      type="text"
      onClick={onClick}
      style={{
        position: 'absolute',
        left: '50%',
        transform: 'translateX(-50%)',
        width: 'min(20em, 24vw)',
        height: token.controlHeightLG + token.paddingXS,
        padding: token.paddingXXS,
        background: token.colorBgContainer,
        border: `${token.lineWidth}px solid ${token.colorBorderSecondary}`,
      }}
    >
      <Flex
        vertical={true}
        align="center"
        style={{ minWidth: 0, width: '100%' }}
      >
        <span
          style={{
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            maxWidth: '100%',
          }}
        >
          {name}
        </span>
        <span
          style={{
            color: token.colorTextSecondary,
            fontSize: token.fontSizeSM,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            maxWidth: '100%',
          }}
        >
          {branch}
        </span>
      </Flex>
    </Button>
  )
}

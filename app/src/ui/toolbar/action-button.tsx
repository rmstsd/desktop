import { Button, Flex, Grid, type ButtonProps } from 'antd'
import * as React from 'react'
import { desktopToken as token } from '../lib/antd-theme'

const toolbarActionHeight = token.controlHeightLG + token.paddingXS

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
  style,
  ...props
}: IActionButtonProps) {
  const screens = Grid.useBreakpoint()
  const compact = compactProp ?? !screens.lg
  const iconWidth = screens.sm ? token.controlHeight : token.controlHeightSM
  return (
    <Button
      {...props}
      type="text"
      title={title ?? (compact ? label : undefined)}
      style={{
        height: compact ? token.controlHeight : toolbarActionHeight,
        paddingBlock: 0,
        paddingInline: compact ? 0 : token.paddingXXS,
        minWidth: compact
          ? iconWidth
          : token.controlHeightLG + token.paddingXXS,
        gap: token.marginXXS,
        ...style,
      }}
    >
      <Flex
        className="toolbar-action-label"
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
  const compact = !screens.lg
  const labelStyle: React.CSSProperties = {
    minWidth: 0,
    maxWidth: '100%',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  }
  return (
    <Button
      className="toolbar-repository-button"
      type="text"
      onClick={onClick}
      title={`${name} · ${branch}`}
      style={{
        width: 'min(20em, 24vw)',
        minWidth: 0,
        height: compact ? token.controlHeight : toolbarActionHeight,
        paddingInline: token.paddingXS,
        paddingBlock: 0,
        background: token.colorBgContainer,
        border: `${token.lineWidth}px solid ${token.colorBorderSecondary}`,
      }}
    >
      <Flex
        className="toolbar-repository-indicator"
        vertical={!compact}
        align="center"
        justify="center"
        gap={compact ? token.marginXS : 0}
        style={{ minWidth: 0, width: '100%' }}
      >
        <span
          style={{
            ...labelStyle,
            flex: 'none',
            maxWidth: compact ? '45%' : '100%',
          }}
        >
          {name}
        </span>
        {compact && <span style={{ color: token.colorTextTertiary }}>·</span>}
        <span
          style={{
            ...labelStyle,
            color: token.colorTextSecondary,
            fontSize: token.fontSizeSM,
          }}
        >
          {branch}
        </span>
      </Flex>
    </Button>
  )
}

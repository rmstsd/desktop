import * as React from 'react'
import { Flex } from 'antd'
import { assertNever } from '../../lib/fatal-error'
import { desktopToken as token } from '../lib/antd-theme'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'

export enum CommitWarningIcon {
  Warning,
  Information,
  Error,
}

const renderIcon = (icon: CommitWarningIcon) => {
  let className = ''
  let symbol = octicons.alert

  switch (icon) {
    case CommitWarningIcon.Warning:
      className = 'warning-icon'
      symbol = octicons.alert
      break
    case CommitWarningIcon.Information:
      className = 'information-icon'
      symbol = octicons.info
      break
    case CommitWarningIcon.Error:
      className = 'error-icon'
      symbol = octicons.stop
      break
    default:
      assertNever(icon, `Unexpected icon value ${icon}`)
  }

  return <Octicon className={className} symbol={symbol} />
}

/** A warning displayed above the commit button
 */
export const CommitWarning: React.FunctionComponent<{
  readonly children?: React.ReactNode

  readonly icon: CommitWarningIcon
}> = props => {
  return (
    <Flex
      className="commit-warning-component"
      align="center"
      gap={token.marginXXS}
      style={{ flex: 'none', marginTop: token.marginXXS }}
      onContextMenu={ignoreContextMenu}
    >
      {renderIcon(props.icon)}
      <div className="warning-message" style={{ minWidth: 0 }}>
        {props.children}
      </div>
    </Flex>
  )
}

const ignoreContextMenu = (event: React.MouseEvent<any>) => {
  event.preventDefault()
}

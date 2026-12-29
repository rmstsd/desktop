import { Button, Flex } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import * as React from 'react'

import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'
import { Banner } from './banner'

interface ISuccessBannerProps {
  readonly children?: React.ReactNode

  readonly timeout: number
  readonly onDismissed: () => void
  readonly onUndo?: () => void
}

export class SuccessBanner extends React.Component<ISuccessBannerProps, {}> {
  private undo = () => {
    this.props.onDismissed()

    if (this.props.onUndo === undefined) {
      return
    }

    this.props.onUndo()
  }

  private renderUndo = () => {
    if (this.props.onUndo === undefined) {
      return
    }
    return (
      <Button type="link" size="small" onClick={this.undo}>
        撤销
      </Button>
    )
  }

  public render() {
    return (
      <Banner
        id="successful"
        timeout={this.props.timeout}
        onDismissed={this.props.onDismissed}
      >
        <span style={{ display: 'inline-flex', color: token.colorSuccess }}>
          <Octicon symbol={octicons.checkCircleFill} />
        </span>
        <Flex
          className="success-banner-content"
          align="center"
          gap={token.marginXS}
          wrap={true}
          style={{ minWidth: 0 }}
        >
          <span>{this.props.children}</span>
          {this.renderUndo()}
        </Flex>
      </Banner>
    )
  }
}

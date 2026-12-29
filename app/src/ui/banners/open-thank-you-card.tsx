import { Button, Flex, Form, Typography } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import * as React from 'react'

import { Banner } from './banner'

interface IOpenThankYouCardProps {
  readonly onDismissed: () => void
  readonly onOpenCard: () => void
  readonly onThrowCardAway: () => void
}

/**
 * A component which tells the user that there is a thank you card for them.
 */
export class OpenThankYouCard extends React.Component<
  IOpenThankYouCardProps,
  {}
> {
  public render() {
    return (
      <Banner id="open-thank-you-card" onDismissed={this.props.onDismissed}>
        <Form onFinish={this.props.onOpenCard}>
          <Flex
            className="contributor-thanks-notice"
            align="center"
            gap={token.marginXS}
            wrap={true}
          >
            <Typography.Text>
              Desktop 团队感谢你为项目作出的贡献。
            </Typography.Text>
            <Button type="link" size="small" onClick={this.props.onOpenCard}>
              查看感谢卡
            </Button>{' '}
            或{' '}
            <Button type="link" size="small" onClick={this.onThrowCardAway}>
              忽略
            </Button>
          </Flex>
        </Form>
      </Banner>
    )
  }

  private onThrowCardAway = () => {
    this.props.onDismissed()
    this.props.onThrowCardAway()
  }
}

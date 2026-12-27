import { Button } from '../lib/antd-ui/button'
import { Form as HeroForm } from '../lib/antd-ui/form'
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
        <HeroForm onSubmit={this.props.onOpenCard}>
          The Desktop team would like to thank you for your contributions.{' '}
          <Button
            variant="ghost"
            className="link-button-component"
            onClick={this.props.onOpenCard}
          >
            Open Your Card
          </Button>{' '}
          or{' '}
          <Button
            variant="ghost"
            className="link-button-component"
            onClick={this.onThrowCardAway}
          >
            Throw It Away
          </Button>
        </HeroForm>
      </Banner>
    )
  }

  private onThrowCardAway = () => {
    this.props.onDismissed()
    this.props.onThrowCardAway()
  }
}

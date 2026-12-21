import { Form as HeroForm } from '@heroui/react/form'
import * as React from 'react'
import { LinkButton } from '../lib/link-button'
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
          <LinkButton onClick={this.props.onOpenCard}>
            Open Your Card
          </LinkButton>{' '}
          or{' '}
          <LinkButton onClick={this.onThrowCardAway}>Throw It Away</LinkButton>
        </HeroForm>
      </Banner>
    )
  }

  private onThrowCardAway = () => {
    this.props.onDismissed()
    this.props.onThrowCardAway()
  }
}

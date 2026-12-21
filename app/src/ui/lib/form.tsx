import { Form as HeroForm } from '@heroui/react/form'
import * as React from 'react'
import classNames from 'classnames'

interface IFormProps {
  readonly children?: React.ReactNode

  /** The class name for the form. */
  readonly className?: string

  /** Called when the form is submitted. */
  readonly onSubmit?: () => void
}

/** A form element with app-standard styles. */
export class Form extends React.Component<IFormProps, {}> {
  public render() {
    const className = classNames('form-component', this.props.className)
    return (
      <HeroForm className={className} onSubmit={this.onSubmit}>
        {this.props.children}
      </HeroForm>
    )
  }

  private onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (this.props.onSubmit) {
      this.props.onSubmit()
    }
  }
}

import { Toolbar as HeroToolbar } from '@heroui/react/toolbar'
import * as React from 'react'

interface IToolbarProps {
  readonly children?: React.ReactNode

  readonly id?: string
}

/** The main application toolbar component. */
export class Toolbar extends React.Component<IToolbarProps, {}> {
  public render() {
    return (
      <HeroToolbar render={props => <div {...props} id={this.props.id} />}>
        {this.props.children}
      </HeroToolbar>
    )
  }
}

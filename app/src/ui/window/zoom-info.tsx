import * as React from 'react'
import { TransitionGroup, CSSTransition } from 'react-transition-group'

interface IZoomInfoProps {
  readonly windowZoomFactor: number
}

interface IZoomInfoState {
  readonly renderTransitionGroup: boolean
  readonly renderInfo: boolean
  readonly transitionName: 'zoom-in' | 'zoom-out'
}

const transitionDuration = 100
const holdDuration = 750

/**
 * A component which displays the current zoom factor of the window
 * when it changes. This component is rendered on top of all other
 * content (except for dialogs, which we can't put ourselves on top of easily at
 * the moment, and the fullscreen notification.)
 */
export class ZoomInfo extends React.Component<IZoomInfoProps, IZoomInfoState> {
  private readonly notificationRef = React.createRef<HTMLDivElement>()
  private infoDisappearTimeoutId: number | null = null
  private transitionGroupDisappearTimeoutId: number | null = null

  public constructor(props: IZoomInfoProps) {
    super(props)

    this.state = {
      renderTransitionGroup: false,
      renderInfo: false,
      transitionName: 'zoom-in',
    }
  }

  public componentDidUpdate(prevProps: IZoomInfoProps) {
    const { windowZoomFactor } = this.props
    if (prevProps.windowZoomFactor === windowZoomFactor) {
      return
    }

    this.clearTimers()
    this.infoDisappearTimeoutId = window.setTimeout(
      this.onInfoDisappearTimeout,
      holdDuration
    )

    this.transitionGroupDisappearTimeoutId = window.setTimeout(
      this.onTransitionGroupDisappearTimeout,
      transitionDuration + holdDuration + transitionDuration
    )

    this.setState({
      renderTransitionGroup: true,
      renderInfo: true,
      transitionName:
        windowZoomFactor > prevProps.windowZoomFactor ? 'zoom-in' : 'zoom-out',
    })
  }

  public componentWillUnmount() {
    this.clearTimers()
  }

  private clearTimers() {
    if (this.infoDisappearTimeoutId !== null) {
      window.clearTimeout(this.infoDisappearTimeoutId)
    }

    if (this.transitionGroupDisappearTimeoutId !== null) {
      window.clearTimeout(this.transitionGroupDisappearTimeoutId)
    }
  }

  private onInfoDisappearTimeout = () => {
    this.setState({ renderInfo: false })
  }

  private onTransitionGroupDisappearTimeout = () => {
    this.setState({ renderTransitionGroup: false })
  }

  private renderZoomInfo() {
    if (!this.state.renderInfo) {
      return null
    }

    const zoomPercent = `${(this.props.windowZoomFactor * 100).toFixed(0)}%`

    return (
      <CSSTransition
        nodeRef={this.notificationRef}
        classNames={this.state.transitionName}
        appear={true}
        enter={false}
        exit={true}
        timeout={transitionDuration}
      >
        <div className="zoom-notification" ref={this.notificationRef}>
          <span>{zoomPercent}</span>
        </div>
      </CSSTransition>
    )
  }

  public render() {
    if (!this.state.renderTransitionGroup) {
      return null
    }

    return (
      <TransitionGroup id="window-zoom-info" className="window-zoom-feedback">
        {this.renderZoomInfo()}
      </TransitionGroup>
    )
  }
}

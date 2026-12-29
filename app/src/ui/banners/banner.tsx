import { Alert, Flex } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import * as React from 'react'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'

interface IBannerProps {
  readonly children?: React.ReactNode

  readonly id?: string
  readonly timeout?: number
  readonly dismissable?: boolean
  readonly className?: string
  readonly onDismissed: () => void
}

export class Banner extends React.Component<IBannerProps, {}> {
  private banner = React.createRef<HTMLDivElement>()

  // Timeout ID for manual focus placement after mounting
  private focusTimeoutId: number | null = null

  // Timeout ID for auto-dismissal of the banner after focus is lost
  private dismissalTimeoutId: number | null = null

  public render() {
    return (
      <div
        className="notification-banner"
        id={this.props.id}
        ref={this.banner}
        style={{ flex: 'none', minWidth: 0 }}
      >
        <Alert
          type={
            this.props.className === 'priority'
              ? 'warning'
              : this.props.id === 'successful'
                ? 'success'
                : 'info'
          }
          title={
            <Flex
              className="notification-banner-content"
              align="center"
              gap={token.marginXS}
              wrap={true}
              style={{ minWidth: 0 }}
            >
              {this.props.children}
            </Flex>
          }
          closable={this.props.dismissable !== false}
          closeIcon={
            <span title="关闭此消息">
              <Octicon symbol={octicons.x} />
            </span>
          }
          onClose={this.props.onDismissed}
          style={{
            borderRadius: 0,
            borderInline: 0,
            borderTop: 0,
            paddingBlock: token.paddingXS,
          }}
        />
      </div>
    )
  }

  public componentDidMount() {
    this.focusTimeoutId = window.setTimeout(() => {
      this.focusOnFirstSuitableElement()
    }, 200)
    this.addDismissalFocusListeners()
  }

  public componentWillUnmount() {
    if (this.focusTimeoutId !== null) {
      window.clearTimeout(this.focusTimeoutId)
      this.focusTimeoutId = null
    }

    this.removeDismissalFocusListeners()
  }

  private focusOnFirstSuitableElement = () => {
    const target =
      this.banner.current?.querySelector('a') ||
      this.banner.current?.querySelector('button')
    target?.focus()
  }

  private addDismissalFocusListeners() {
    this.banner.current?.addEventListener('focusin', this.onFocusIn)
    this.banner.current?.addEventListener('focusout', this.onFocusOut)
  }

  private removeDismissalFocusListeners() {
    this.banner.current?.removeEventListener('focusout', this.onFocusOut)
    this.banner.current?.removeEventListener('focusin', this.onFocusIn)
  }

  private onFocusIn = () => {
    if (this.dismissalTimeoutId !== null) {
      window.clearTimeout(this.dismissalTimeoutId)
      this.dismissalTimeoutId = null
    }
  }

  private onFocusOut = async (event: FocusEvent) => {
    const { dismissable, onDismissed, timeout } = this.props

    if (
      event.relatedTarget &&
      this.banner.current?.contains(event.relatedTarget as Node)
    ) {
      return
    }

    if (dismissable !== false && timeout !== undefined) {
      this.dismissalTimeoutId = window.setTimeout(() => {
        onDismissed()
      }, timeout)
    }
  }
}

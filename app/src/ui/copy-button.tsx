import React from 'react'
import * as octicons from './octicons/octicons.generated'
import { Octicon } from './octicons'
import { Button } from './lib/button'
import { AriaLiveContainer } from './accessibility/aria-live-container'
import { writeClipboardText } from './main-process-proxy'

interface ICopyButtonProps {
  readonly copyContent: string
  readonly ariaLabel: string
}

interface ICopyButtonState {
  readonly showCopied: boolean
}

export class CopyButton extends React.Component<
  ICopyButtonProps,
  ICopyButtonState
> {
  private resetTimer?: number

  public constructor(props: ICopyButtonProps) {
    super(props)

    this.state = {
      showCopied: false,
    }
  }

  public componentWillUnmount() {
    window.clearTimeout(this.resetTimer)
  }

  private onCopy = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault()
    const button = e.currentTarget
    if (
      !(await writeClipboardText(this.props.copyContent)) ||
      !button.isConnected
    ) {
      return
    }

    window.clearTimeout(this.resetTimer)
    this.setState({ showCopied: true })
    this.resetTimer = window.setTimeout(() => {
      this.setState({ showCopied: false })
    }, 2000)
  }

  public renderSymbol() {
    const { showCopied } = this.state

    const symbol = showCopied ? octicons.check : octicons.copy

    return <Octicon symbol={symbol} height={24} />
  }

  public render() {
    const { ariaLabel } = this.props
    const { showCopied } = this.state

    const copiedMessage = '已复制'
    const ariaMessage = showCopied ? copiedMessage : ''
    return (
      <Button
        className="copy-button"
        tooltip={showCopied ? copiedMessage : ariaLabel}
        ariaLabel={ariaLabel}
        onClick={this.onCopy}
        openTooltipOnClick={true}
        applyTooltipAriaDescribedBy={false}
      >
        {this.renderSymbol()}
        <AriaLiveContainer
          message={ariaMessage}
          trackedUserInput={ariaMessage}
        />
      </Button>
    )
  }
}

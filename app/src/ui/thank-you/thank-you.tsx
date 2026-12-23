import { ModalHost } from '../window/modal-host'
import { Form } from '@heroui/react/form'
import { Fieldset } from '@heroui/react/fieldset'
import { Button } from '@heroui/react/button'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { Modal } from '@heroui/react/modal'
import * as React from 'react'
import { DesktopFakeRepository } from '../../lib/desktop-fake-repository'
import { ReleaseNote } from '../../models/release-notes'

import { RichText } from '../lib/rich-text'
import Confetti from 'react-confetti'

interface IThankYouProps {
  readonly onDismissed: () => void
  readonly userContributions: ReadonlyArray<ReleaseNote>
  readonly friendlyName: string
  readonly latestVersion: string | null
}

interface IThankYouState {
  readonly confettiHost?: HTMLDialogElement
  readonly confettiRect?: DOMRect
}

export class ThankYou extends React.Component<IThankYouProps, IThankYouState> {
  public constructor(props: IThankYouProps) {
    super(props)
    this.state = {}
  }
  private renderList(
    releaseEntries: ReadonlyArray<ReleaseNote>
  ): React.JSX.Element | null {
    if (releaseEntries.length === 0) {
      return null
    }

    const options = new Array<React.JSX.Element>()

    for (const [i, entry] of releaseEntries.entries()) {
      options.push(
        <li key={i}>
          <RichText
            text={entry.message}
            renderUrlsAsLinks
            repository={DesktopFakeRepository}
          />
        </li>
      )
    }

    return (
      <div className="section">
        <ul className="entries">{options}</ul>
      </div>
    )
  }

  private renderConfetti() {
    const { confettiHost } = this.state
    if (confettiHost) {
      const { left, top } = this.state.confettiRect ?? { left: 0, top: 0 }

      return (
        <Confetti
          recycle={false}
          numberOfPieces={750}
          width={window.innerWidth}
          height={window.innerHeight}
          style={{ left, top }}
        />
      )
    }

    return undefined
  }

  private updateConfettiRect = (e: Event) => {
    if (e.currentTarget instanceof HTMLElement) {
      const { offsetLeft: x, offsetTop: y } = e.currentTarget
      const { innerWidth: w, innerHeight: h } = window
      const confettiRect = new DOMRect(-Math.round(x), -Math.round(y), w, h)
      this.setState({ confettiRect })
    }
  }

  private onDialogRef = (dialog: HTMLDialogElement | null) => {
    this.setState({ confettiHost: dialog ?? undefined })
    dialog?.addEventListener('dialog-show', this.updateConfettiRect)
  }

  public render() {
    const version =
      this.props.latestVersion !== null ? ` ${this.props.latestVersion}` : ''
    const thankYouNote = (
      <>
        Thanks so much for all your hard work on GitHub Desktop{version}. We're
        so grateful for your willingness to contribute and make the app better
        for everyone!
      </>
    )

    return (
      <ModalHost
        id="thank-you-notes"
        onDialogRef={this.onDialogRef}
        onDismissed={this.props.onDismissed}
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading
                level={1}
                id={headingId}
              >{`Thank you ${this.props.friendlyName}! 🎉`}</Modal.Heading>
              <Button
                variant="ghost"
                size="sm"
                className="close"
                onPress={dismiss}
              >
                <span className="sr-only">关闭</span>
                <Octicon symbol={closeIcon} />
              </Button>
            </Modal.Header>
            <Form onSubmit={submit} onReset={dismiss}>
              <Fieldset>
                <Modal.Body className="dialog-content">
                  <div className="container">
                    <div className="thank-you-note">{thankYouNote}</div>
                    <div className="contributions-heading">
                      You contributed:
                    </div>
                    <div className="contributions">
                      {this.renderList(this.props.userContributions)}
                    </div>
                    {this.renderConfetti()}
                  </div>
                </Modal.Body>
              </Fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }
}

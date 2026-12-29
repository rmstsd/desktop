import { Button, Flex, Form, Typography } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import { ModalHost } from '../window/modal-host'

import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import * as React from 'react'
import { createPortal } from 'react-dom'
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
  readonly confettiHost?: HTMLElement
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
      <ul style={{ margin: 0, paddingLeft: token.paddingLG }}>{options}</ul>
    )
  }

  private renderConfetti() {
    const { confettiHost } = this.state
    if (
      confettiHost &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return createPortal(
        <Confetti
          recycle={false}
          numberOfPieces={750}
          width={window.innerWidth}
          height={window.innerHeight}
          style={{
            position: 'fixed',
            inset: 0,
            pointerEvents: 'none',
            zIndex: token.zIndexPopupBase + 1,
          }}
        />,
        document.body
      )
    }

    return undefined
  }

  private onDialogRef = (dialog: HTMLElement | null) => {
    this.setState({ confettiHost: dialog ?? undefined })
  }

  public render() {
    const version =
      this.props.latestVersion !== null ? ` ${this.props.latestVersion}` : ''
    const thankYouNote = (
      <>
        感谢你为 GitHub Desktop{version}{' '}
        付出的努力！你的贡献让每个人都能使用更好的应用。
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
            <Flex
              className="dialog-header"
              align="center"
              gap={token.marginXS}
              style={{
                padding: `${token.paddingSM}px ${token.paddingLG}px`,
                height: 'auto',
              }}
            >
              <Typography.Title
                id={headingId}
                level={5}
                style={{ margin: 0, flex: 1, minWidth: 0 }}
              >{`感谢你，${this.props.friendlyName}！🎉`}</Typography.Title>
              <Button
                type="text"
                size="small"
                className="close"
                onClick={dismiss}
                title="关闭"
              >
                <span className="sr-only">关闭</span>
                <Octicon symbol={closeIcon} />
              </Button>
            </Flex>
            <Form onFinish={() => submit()} onReset={dismiss} layout="vertical">
              <Flex
                className="contributor-thanks-body"
                vertical={true}
                style={{ flex: '1 1 auto', minWidth: 0, minHeight: 0 }}
              >
                <Flex
                  className="dialog-content"
                  vertical={true}
                  gap={token.marginSM}
                  style={{
                    padding: token.paddingLG,
                    paddingTop: token.paddingXS,
                    minWidth: 0,
                    overflow: 'auto',
                  }}
                >
                  <Typography.Paragraph style={{ margin: 0 }}>
                    {thankYouNote}
                  </Typography.Paragraph>
                  <Typography.Text strong={true}>你的贡献：</Typography.Text>
                  {this.renderList(this.props.userContributions)}
                  {this.renderConfetti()}
                </Flex>
              </Flex>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }
}

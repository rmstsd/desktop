import { Button as HeroButton, Flex, Form, Typography } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import { ModalHost } from '../window/modal-host'

import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { cancelOnSubmit, confirmAction } from '../dialog/form-actions'

import * as React from 'react'
import { formatDate } from '../../lib/format-date'
import { ReleaseNote, ReleaseSummary } from '../../models/release-notes'
import { updateStore } from '../lib/update-store'

import { RichText } from '../lib/rich-text'
import { shell } from '../../lib/app-shell'
import { ReleaseNotesUri } from '../lib/releases'

import { DesktopFakeRepository } from '../../lib/desktop-fake-repository'
import { SandboxedMarkdown } from '../lib/sandboxed-markdown'

interface IReleaseNotesProps {
  readonly onDismissed: () => void
  readonly newReleases: ReadonlyArray<ReleaseSummary>
  readonly underlineLinks: boolean
}

/**
 * The dialog to show with details about the newest release
 */
export class ReleaseNotes extends React.Component<IReleaseNotesProps, {}> {
  private renderList(
    releaseEntries: ReadonlyArray<ReleaseNote>,
    header: string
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
      <Flex className="release-notes-section" vertical={true} gap={token.marginXS}>
        <Typography.Text strong={true}>{header}</Typography.Text>
        <ul style={{ margin: 0, paddingLeft: token.paddingLG }}>{options}</ul>
      </Flex>
    )
  }

  private drawSingleColumnLayout(release: ReleaseSummary): React.JSX.Element {
    return (
      <Flex className="release-notes-summary" vertical={true} gap={token.marginLG}>
        {this.renderList(release.bugfixes, '问题修复')}
        {this.renderList(release.enhancements, '功能改进')}
        {this.renderList(release.other, '其他更新')}
      </Flex>
    )
  }

  private drawTwoColumnLayout(release: ReleaseSummary): React.JSX.Element {
    return (
      <Flex className="release-notes-columns" gap={token.marginLG} wrap={true}>
        <Flex
          className="release-notes-enhancements"
          vertical={true}
          gap={token.marginLG}
          style={{ flex: '1 1 16em', minWidth: 0 }}
        >
          {this.renderList(release.enhancements, '功能改进')}
          {this.renderList(release.other, '其他更新')}
        </Flex>
        <Flex
          className="release-notes-fixes"
          vertical={true}
          style={{ flex: '1 1 16em', minWidth: 0 }}
        >
          {this.renderList(release.bugfixes, '问题修复')}
        </Flex>
      </Flex>
    )
  }

  /**
   * If there is just one release, it returns it. If multiple, it merges the release notes.
   */
  private getDisplayRelease = () => {
    const { newReleases } = this.props

    const latestRelease = newReleases.at(0)
    const oldestRelease = newReleases.at(-1)

    if (latestRelease === undefined || oldestRelease === undefined) {
      return undefined
    }

    const latestDate = formatDate(new Date(latestRelease.datePublished))
    if (latestRelease === oldestRelease) {
      return { ...latestRelease, datePublished: latestDate }
    }

    const oldestDate = formatDate(new Date(oldestRelease.datePublished))
    return {
      latestVersion: `${oldestRelease.latestVersion} - ${latestRelease.latestVersion}`,
      datePublished: `${oldestDate} 至 ${latestDate}`,
      enhancements: newReleases.flatMap(r => r.enhancements),
      bugfixes: newReleases.flatMap(r => r.bugfixes),
      pretext: newReleases.flatMap(r => r.pretext),
      other: [],
      thankYous: [],
    }
  }

  private renderPretext = (pretext: ReadonlyArray<ReleaseNote>) => {
    if (pretext.length === 0) {
      return
    }

    return (
      <SandboxedMarkdown
        markdown={pretext[0].message}
        onMarkdownLinkClicked={this.onMarkdownLinkClicked}
        underlineLinks={this.props.underlineLinks}
        title="Markdown 格式的发行说明"
      />
    )
  }

  private onDismissed = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault()
    this.props.onDismissed()
  }

  private renderButtons = () => {
    const latestVersion = this.props.newReleases[0].latestVersion
    if (latestVersion === __APP_VERSION__) {
      return (
        <HeroButton
          type="primary"
          htmlType="submit"
          onClickCapture={this.onDismissed}
        >
          关闭
        </HeroButton>
      )
    }

    return (
      <Flex
        className="release-notes-actions"
        gap={token.marginXS}
        justify="end"
        wrap={true}
      >
        <HeroButton
          type="default"
          htmlType="submit"
          onClickCapture={cancelOnSubmit}
        >
          关闭
        </HeroButton>
        <HeroButton type="primary" htmlType="button" onClick={confirmAction}>
          {'安装并重启'}
        </HeroButton>
      </Flex>
    )
  }

  public render() {
    const release = this.getDisplayRelease()

    if (release === undefined) {
      return null
    }

    const { latestVersion, datePublished, enhancements, bugfixes, pretext } =
      release

    const contents =
      enhancements.length > 0 && bugfixes.length > 0
        ? this.drawTwoColumnLayout(release)
        : this.drawSingleColumnLayout(release)

    const dialogHeader = (
      <Flex className="release-version-details" vertical={true} gap={token.marginXXS}>
        <span>版本 {latestVersion}</span>
        <Typography.Text
          type="secondary"
          style={{ fontSize: token.fontSizeSM, fontWeight: 'normal' }}
        >
          {datePublished}
        </Typography.Text>
      </Flex>
    )

    return (
      <ModalHost
        id="release-notes"
        onDismissed={this.props.onDismissed}
        onSubmit={this.updateNow}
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
              >
                {dialogHeader}
              </Typography.Title>
              <HeroButton
                type="text"
                size="small"
                className="close"
                onClick={dismiss}
                title="关闭"
              >
                <span className="sr-only">关闭</span>
                <Octicon symbol={closeIcon} />
              </HeroButton>
            </Flex>
            <Form onFinish={() => submit()} onReset={dismiss} layout="vertical">
              <Flex
                className="release-notes-body"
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
                  {this.renderPretext(pretext)}
                  {contents}
                </Flex>
                <Flex
                  className="dialog-footer"
                  justify="end"
                  gap={token.marginXS}
                  wrap={true}
                  style={{
                    padding: `${token.paddingSM}px ${token.paddingLG}px`,
                    background: token.colorBgLayout,
                    borderTop: `${token.lineWidth}px solid ${token.colorBorderSecondary}`,
                  }}
                >
                  <HeroButton type="link" onClick={this.showAllReleaseNotes}>
                    查看全部发行说明
                  </HeroButton>
                  {this.renderButtons()}
                </Flex>
              </Flex>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private updateNow = () => {
    updateStore.quitAndInstallUpdate()
  }

  private showAllReleaseNotes = () => {
    shell.openExternal(ReleaseNotesUri)
  }

  private onMarkdownLinkClicked = (url: string) => {
    shell.openExternal(url)
  }
}

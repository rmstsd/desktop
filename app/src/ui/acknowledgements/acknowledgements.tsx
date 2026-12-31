import { Button, Flex, Form, Spin, Typography } from 'antd'
import { dialogStyles } from '../lib/antd-theme'
import { ModalHost } from '../window/modal-host'

import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { openExternalLink } from '../lib/open-external-link'

import * as Path from 'path'
import * as Fs from 'fs'
import * as React from 'react'
import { getAppPath } from '../lib/app-proxy'

const WebsiteURL = 'https://desktop.github.com'
const RepositoryURL = 'https://github.com/desktop/desktop'

interface IAcknowledgementsProps {
  /** The function to call when the dialog should be dismissed. */
  readonly onDismissed: () => void

  /**
   * The currently installed (and running) version of the app.
   */
  readonly applicationVersion: string
}

interface ILicense {
  readonly repository?: string
  readonly sourceText?: string
  readonly license?: string
}

type Licenses = { [key: string]: ILicense }

interface IAcknowledgementsState {
  readonly licenses: Licenses | null
}

/** The component which displays the licenses for packages used in the app. */
export class Acknowledgements extends React.Component<
  IAcknowledgementsProps,
  IAcknowledgementsState
> {
  public constructor(props: IAcknowledgementsProps) {
    super(props)

    this.state = { licenses: null }
  }

  public async componentDidMount() {
    const path = Path.join(await getAppPath(), 'static', 'licenses.json')
    Fs.readFile(path, 'utf8', (err, data) => {
      if (err) {
        log.error('Error loading licenses', err)
        return
      }

      const parsed = JSON.parse(data)
      if (!parsed) {
        log.warn(`Couldn't parse licenses!`)
        return
      }

      this.setState({ licenses: parsed })
    })
  }

  private renderLicenses(licenses: Licenses) {
    const elements = []
    for (const [index, key] of Object.keys(licenses).sort().entries()) {
      // The first entry is Desktop itself. We don't need to thank us.
      if (index === 0) {
        continue
      }

      const license = licenses[key]
      const repository = license.repository
      let nameElement

      if (repository) {
        const uri = normalizedGitHubURL(repository)
        nameElement = (
          <Typography.Link href={uri} onClick={openExternalLink}>
            {key}
          </Typography.Link>
        )
      } else {
        nameElement = key
      }

      let licenseText

      if (license.sourceText) {
        licenseText = license.sourceText
      } else if (license.license) {
        licenseText = `${license.license} 许可证`
      } else {
        licenseText = '未知许可证'
      }

      const nameHeader = <h2 key={`${key}-header`}>{nameElement}</h2>
      const licenseParagraph = (
        <p key={`${key}-text`} className="license-text">
          {licenseText}
        </p>
      )

      elements.push(nameHeader, licenseParagraph)
    }

    return elements
  }

  public render() {
    const licenses = this.state.licenses

    let desktopLicense: React.JSX.Element | null = null
    if (licenses) {
      const key = `desktop@${this.props.applicationVersion}`
      const entry = licenses[key]
      desktopLicense = <p className="license-text">{entry.sourceText}</p>
    }

    return (
      <ModalHost
        id="acknowledgements"
        onDismissed={this.props.onDismissed}
        onSubmit={this.props.onDismissed}
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Flex className="dialog-header" style={dialogStyles.header}>
              <Typography.Title
                id={headingId}
                level={4}
                style={dialogStyles.heading}
              >
                许可证和开源声明
              </Typography.Title>
              <Button
                type="text"
                size="small"
                className="close"
                onClick={dismiss}
              >
                <span className="sr-only">关闭</span>
                <Octicon symbol={closeIcon} />
              </Button>
            </Flex>
            <Form layout="vertical" onFinish={() => submit()} onReset={dismiss}>
              <Flex
                className="dialog-content"
                vertical
                style={dialogStyles.body}
              >
                <p>
                  <Typography.Link href={WebsiteURL} onClick={openExternalLink}>
                    GitHub Desktop
                  </Typography.Link>{' '}
                  是根据 MIT 许可证发布的开源项目。你可以在{' '}
                  <Typography.Link
                    href={RepositoryURL}
                    onClick={openExternalLink}
                  >
                    GitHub
                  </Typography.Link>{' '}
                  上查看源代码并参与贡献。
                </p>

                <p>
                  提交历史的提交关系图基于{' '}
                  <Typography.Link
                    href="https://github.com/microsoft/vscode/blob/main/src/vs/workbench/contrib/scm/browser/scmHistory.ts"
                    onClick={openExternalLink}
                  >
                    VS Code
                  </Typography.Link>{' '}
                  的开源实现（
                  <Typography.Link
                    href="https://github.com/microsoft/vscode/blob/main/LICENSE.txt"
                    onClick={openExternalLink}
                  >
                    MIT
                  </Typography.Link>{' '}
                  许可证）。
                </p>

                {desktopLicense}

                <p>GitHub Desktop 还包含以下第三方库。</p>

                {licenses ? (
                  this.renderLicenses(licenses)
                ) : (
                  <Spin size="small" />
                )}
              </Flex>

              <Flex className="dialog-footer" style={dialogStyles.footer}>
                <Button type="primary" htmlType="submit">
                  关闭
                </Button>
              </Flex>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }
}

/** Normalize a package URL to a GitHub URL. */
function normalizedGitHubURL(url: string): string {
  let newURL = url
  newURL = newURL.replace('git+https://github.com', 'https://github.com')
  newURL = newURL.replace('git+ssh://git@github.com', 'https://github.com')
  return newURL
}

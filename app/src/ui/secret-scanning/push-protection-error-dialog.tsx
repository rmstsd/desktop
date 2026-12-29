import { ModalHost } from '../window/modal-host'
import { x as closeIcon } from '../octicons/octicons.generated'

import { openExternalLink } from '../lib/open-external-link'
import { controlAttributes } from '../lib/aria-types'
import * as React from 'react'
import { Button, Flex, Form, Typography } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import { List } from '../lib/list'

import { PushProtectionErrorLocation } from './push-protection-error-location'
import { IAPICreatePushProtectionBypassResponse } from '../../lib/api'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'

/** Represents the location of a detected secret detected on push  */
export interface ISecretLocation {
  /**The SHA of the commit where the secret was detected. */
  commitSha: string
  /** The file path where the secret is located. */
  path: string
  /** The line number in the file where the secret is found. */
  lineNumber: number
}

/** Represents secret detected by GitHub's Secret Scanning feature on push. */
export interface ISecretScanResult {
  /** The id used in the bypassURL to unique identify this secret */
  id: string
  /** The name of the secret - e.g "GitHub Access Token" */
  description: string
  /** The location of the secret, given as a commitSha, file path, and line number */
  locations: ReadonlyArray<ISecretLocation>
  /** The URL to use to get to GitHub.com's dialog for bypassing blocking the push of the secret  */
  bypassURL: string
  /** The user cannot bypass themselves, but can request a bypass */
  requiresApproval: boolean
}

interface IPushProtectionErrorDialogProps {
  /** The secrets that were detected on push */
  readonly secrets: ReadonlyArray<ISecretScanResult>

  /** The function to call when the user clicks the bypass button */
  readonly bypassPushProtection: (
    secret: ISecretScanResult
  ) => Promise<IAPICreatePushProtectionBypassResponse | null>

  readonly onDelegatedBypassLinkClick: () => void

  readonly onRemediationInstructionsLinkClick: () => void

  readonly onDismissed: () => void
}

interface IPushProtectionErrorDialogState {
  readonly secretsBypassed: Map<string, boolean>
  readonly expanded: ReadonlySet<string>
}

/**
 * The dialog shown when a push is denied by GitHub's push protection feature of secret scanning.
 */
export class PushProtectionErrorDialog extends React.Component<
  IPushProtectionErrorDialogProps,
  IPushProtectionErrorDialogState
> {
  public constructor(props: IPushProtectionErrorDialogProps) {
    super(props)
    this.state = {
      secretsBypassed: new Map(),
      expanded: new Set(),
    }
  }

  public render() {
    return (
      <ModalHost
        onDismissed={this.props.onDismissed}
        onSubmit={this.props.onDismissed}
        role="alertdialog"
        ariaDescribedBy="push-protection-error-dialog-description"
        className="push-protection-error-dialog error"
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Flex
              className="dialog-header"
              align="center"
              gap={token.marginXS}
              style={{ padding: token.padding }}
            >
              <Typography.Title
                level={4}
                id={headingId}
                style={{ margin: 0, flex: 1 }}
              >
                {__DARWIN__
                  ? 'Push Blocked: Secret Detected'
                  : 'Push blocked: secret detected'}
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
                vertical={true}
                style={{
                  paddingInline: token.padding,
                  maxHeight: '65vh',
                  overflow: 'auto',
                }}
              >
                <div
                  className="push-protection-error-details"
                  id="push-protection-error-dialog-description"
                >
                  <p>
                    <Typography.Link
                      href="https://docs.github.com/code-security/secret-scanning/protecting-pushes-with-secret-scanning"
                      className="link-button-component"
                      onClick={openExternalLink}
                    >
                      Secret Scanning
                    </Typography.Link>{' '}
                    found secret(s) in the commit(s) you attempted to push.{' '}
                  </p>
                  <p>
                    Allowing secrets risks exposure. Consider{' '}
                    <Typography.Link
                      href="https://docs.github.com/code-security/secret-scanning/working-with-secret-scanning-and-push-protection/working-with-push-protection-in-the-github-ui#resolving-a-blocked-commit"
                      className="link-button-component"
                      onClick={event => {
                        openExternalLink(event)
                        this.props.onRemediationInstructionsLinkClick()
                      }}
                    >
                      removing the secret from your commit and commit history.
                    </Typography.Link>
                  </p>
                  Exposing this secret can allow someone to:
                  <ul>
                    <li>Verify the identity of the secret(s)</li>
                    <li>Know which resources the secret(s) can access</li>
                    <li>Act on behalf of the secret's owner</li>
                    <li>
                      Push the secret(s) to this repository without being
                      blocked
                    </li>
                  </ul>
                  {this.renderSecrets()}
                </div>
              </Flex>
              <Flex
                className="dialog-footer"
                justify="end"
                style={{ padding: token.padding }}
              >
                <Button
                  type="primary"
                  className="button-component"
                  htmlType="submit"
                >
                  确定
                </Button>
              </Flex>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private renderSecretDescription = (secret: ISecretScanResult) => {
    return this.props.secrets.filter(s => s.description === secret.description)
      .length > 1
      ? `${secret.description} (${secret.id})`
      : secret.description
  }

  private bypassSecret = (secret: ISecretScanResult) => {
    return async () => {
      const bypassed = await this.props.bypassPushProtection(secret)
      if (bypassed) {
        this.setState(prevState => ({
          secretsBypassed: new Map(prevState.secretsBypassed).set(
            secret.id,
            true
          ),
        }))
      }
    }
  }

  private renderBypassButton = (secret: ISecretScanResult) => {
    if (secret.requiresApproval) {
      return (
        <Typography.Link
          href={secret.bypassURL}
          className="link-button-component"
          onClick={event => {
            openExternalLink(event)
            this.props.onDelegatedBypassLinkClick()
          }}
          {...controlAttributes({ label: `Bypass ${secret.description}` })}
        >
          Bypass
        </Typography.Link>
      )
    }

    if (this.state.secretsBypassed.get(secret.id)) {
      return (
        <span className="bypass-success">
          Bypassed{' '}
          <Octicon symbol={octicons.check} className="bypass-success" />{' '}
        </span>
      )
    }

    return (
      <Button
        type="text"
        className="link-button-component"
        onClick={this.bypassSecret(secret)}
        {...controlAttributes({ label: `Bypass ${secret.description}` })}
      >
        Bypass
      </Button>
    )
  }

  private toggleLocations = (id: string) => {
    this.setState(state => {
      const expanded = new Set(state.expanded)
      if (expanded.has(id)) {
        expanded.delete(id)
      } else {
        expanded.add(id)
      }
      return { expanded }
    })
  }

  private renderSecrets = () => {
    const rows = this.props.secrets.flatMap(secret => {
      const count = this.state.expanded.has(secret.id)
        ? secret.locations.length
        : Math.min(1, secret.locations.length)
      return Array.from({ length: count + 1 }, (_, index) => ({
        secret,
        locationIndex: index - 1,
      }))
    })
    const rowHeight = token.controlHeight
    return (
      <div
        className="secret-list"
        style={{
          height: Math.min(rows.length, 7) * rowHeight,
          marginTop: token.marginXS,
        }}
      >
        <List
          role="list"
          rowCount={rows.length}
          rowHeight={rowHeight}
          selectedRows={[]}
          canSelectRow={() => false}
          shouldDisableTabFocus={true}
          rowRenderer={index => {
            const { secret, locationIndex } = rows[index]
            if (locationIndex >= 0) {
              return (
                <PushProtectionErrorLocation
                  location={secret.locations[locationIndex]}
                  expanded={this.state.expanded.has(secret.id)}
                  onToggle={
                    locationIndex === 0 && secret.locations.length > 1
                      ? () => this.toggleLocations(secret.id)
                      : undefined
                  }
                />
              )
            }
            const description = this.renderSecretDescription(secret)
            return (
              <Flex
                className="secret-list-item-header"
                align="center"
                gap={token.marginXS}
                style={{ width: '100%', paddingInline: token.paddingXS }}
              >
                <Typography.Text
                  strong={true}
                  ellipsis={{ tooltip: description }}
                  style={{ flex: 1 }}
                >
                  {description}
                </Typography.Text>
                {this.renderBypassButton(secret)}
              </Flex>
            )
          }}
        />
      </div>
    )
  }
}

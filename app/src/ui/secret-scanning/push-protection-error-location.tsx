import {
  copy as copyIcon,
  check as copiedIcon,
} from '../octicons/octicons.generated'
import { copyText } from '../lib/copy-text'
import { Button } from '../lib/antd-ui/button'
import { controlAttributes } from '../lib/aria-types'
import { Tooltip } from '../lib/antd-ui/tooltip'
import * as React from 'react'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'

import {
  ISecretLocation,
  ISecretScanResult,
} from './push-protection-error-dialog'
import { PathText } from '../lib/path-text'

interface IPushProtectionErrorLocationProps {
  readonly secret: ISecretScanResult
}

interface IPushProtectionErrorLocationState {
  readonly showMoreLocations: boolean
}

/**
 * The dialog shown when a push is denied by GitHub's push protection feature of secret scanning.
 */
export class PushProtectionErrorLocation extends React.Component<
  IPushProtectionErrorLocationProps,
  IPushProtectionErrorLocationState
> {
  public constructor(props: IPushProtectionErrorLocationProps) {
    super(props)
    this.state = {
      showMoreLocations: false,
    }
  }

  private onClickShowMoreLocations = () => {
    this.setState({ showMoreLocations: !this.state.showMoreLocations })
  }

  private renderLocation(location: ISecretLocation, isFirst: boolean = false) {
    return (
      <span className="secret-location-details">
        <span className="commit-sha">
          <Octicon symbol={octicons.gitCommit} />
          <span className="ref selectable-text">
            {location.commitSha.substring(0, 7)}
          </span>
          <Tooltip delay={400}>
            <Button
              variant="ghost"
              className="button-component copy-button"
              onPress={event => copyText(event.target, location.commitSha)}
              {...controlAttributes({ label: 'Copy the full SHA' })}
            >
              <Octicon
                symbol={copyIcon}
                className="copy-icon"
                height={24}
              />
              <Octicon
                symbol={copiedIcon}
                className="copied-icon"
                height={24}
              />
              <span role="status" className="sr-only" />
            </Button>
            <Tooltip.Content>{'Copy the full SHA'}</Tooltip.Content>
          </Tooltip>
        </span>
        <span className="secret-path">
          <span className="ref selectable-text">
            <PathText
              path={location.path}
              availableWidth={isFirst ? 200 : 275}
            />
            at line {location.lineNumber}
          </span>
        </span>
      </span>
    )
  }

  public render() {
    const { secret } = this.props
    const { showMoreLocations } = this.state
    const firstLocation = secret.locations.at(0)
    const showMoreLocationsToggle = secret.locations.length > 1
    const toggleText = showMoreLocations
      ? 'Show Less Locations'
      : 'Show More locations'
    if (firstLocation === undefined) {
      return null
    }

    return (
      <span className="secret-location">
        <span className="first-location">
          {this.renderLocation(firstLocation, true)}
          {showMoreLocationsToggle && (
            <Tooltip delay={400} isDisabled={!toggleText}>
              <Button
                variant="secondary"
                className="button-component"
                onClick={this.onClickShowMoreLocations}
                {...controlAttributes({ label: toggleText })}
              >
                <Octicon symbol={octicons.kebabHorizontal} />
              </Button>
              <Tooltip.Content>{toggleText}</Tooltip.Content>
            </Tooltip>
          )}
        </span>

        {showMoreLocations && (
          <>
            {secret.locations.map((location, index) => {
              if (index === 0) {
                return null
              }
              return this.renderLocation(location)
            })}
          </>
        )}
      </span>
    )
  }
}

import { Link } from '../lib/antd-ui/link'
import { openExternalLink } from '../lib/open-external-link'
import * as React from 'react'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'
import { Banner } from './banner'

import { setNumber } from '../../lib/local-storage'

export const UnsupportedOSBannerDismissedAtKey =
  'unsupported-os-banner-dismissed-at'

export class OSVersionNoLongerSupportedBanner extends React.Component<{
  onDismissed: () => void
}> {
  private onDismissed = () => {
    setNumber(UnsupportedOSBannerDismissedAtKey, Date.now())
    this.props.onDismissed()
  }

  public render() {
    return (
      <Banner
        id="os-not-supported-banner"
        dismissable
        onDismissed={this.onDismissed}
      >
        <Octicon className="alert-icon" symbol={octicons.alert} />
        This operating system is no longer supported. Software updates have been
        disabled.
        <Link
          href="https://docs.github.com/en/desktop/installing-and-configuring-github-desktop/overview/supported-operating-systems"
          className="link-button-component"
          onClick={openExternalLink}
        >
          Support details
        </Link>
      </Banner>
    )
  }
}

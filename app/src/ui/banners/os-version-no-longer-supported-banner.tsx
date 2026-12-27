import { Typography } from 'antd'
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
        dismissable={true}
        onDismissed={this.onDismissed}
      >
        <Octicon className="alert-icon" symbol={octicons.alert} />
        <Typography.Text>
          当前操作系统已不再受支持，软件更新已停用。
        </Typography.Text>
        <Typography.Link
          href="https://docs.github.com/en/desktop/installing-and-configuring-github-desktop/overview/supported-operating-systems"
          onClick={openExternalLink}
        >
          查看支持详情
        </Typography.Link>
      </Banner>
    )
  }
}

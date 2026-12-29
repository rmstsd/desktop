import { Button, Flex } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import * as React from 'react'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'
import { Banner } from './banner'

interface ICherryPickConflictsBannerProps {
  /** branch the user is rebasing into */
  readonly targetBranchName: string
  /** callback to fire when the dialog should be reopened */
  readonly onOpenConflictsDialog: () => void
  /** callback to fire to dismiss the banner */
  readonly onDismissed: () => void
}

export class CherryPickConflictsBanner extends React.Component<
  ICherryPickConflictsBannerProps,
  {}
> {
  private openDialog = async () => {
    this.props.onDismissed()
    this.props.onOpenConflictsDialog()
  }

  private onDismissed = () => {
    log.warn(
      `[CherryPickConflictsBanner] this is not dismissable by default unless the user clicks on the link`
    )
  }

  public render() {
    return (
      <Banner
        id="cherry-pick-conflicts-banner"
        dismissable={false}
        onDismissed={this.onDismissed}
      >
        <Octicon className="alert-icon" symbol={octicons.alert} />
        <Flex
          className="cherry-pick-conflict-notice"
          align="center"
          gap={token.marginXS}
          wrap={true}
          style={{ minWidth: 0 }}
        >
          <span>
            解决冲突后，才能继续将提交拣选到{' '}
            <strong>{this.props.targetBranchName}</strong>。
          </span>
          <Button type="link" size="small" onClick={this.openDialog}>
            查看冲突
          </Button>
        </Flex>
      </Banner>
    )
  }
}

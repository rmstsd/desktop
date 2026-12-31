import { Button, Checkbox, Flex, Form, Typography } from 'antd'
import { dialogStyles } from '../lib/antd-theme'
import { ModalHost } from '../window/modal-host'

import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import * as React from 'react'
import { Account } from '../../models/account'

interface IConfirmAccountSignOutProps {
  readonly account: Account
  readonly repositoryCount: number
  readonly onComplete: (clearAssignments: boolean | undefined) => void
  readonly onDismissed: () => void
}

interface IConfirmAccountSignOutState {
  readonly clearAssignments: boolean
}

/** Confirms sign-out and whether repository assignments should be cleared. */
export class ConfirmAccountSignOut extends React.Component<
  IConfirmAccountSignOutProps,
  IConfirmAccountSignOutState
> {
  public constructor(props: IConfirmAccountSignOutProps) {
    super(props)
    this.state = { clearAssignments: false }
  }

  private onChange = (checked: boolean) => {
    this.setState({ clearAssignments: checked })
  }

  private onSubmit = () => {
    this.props.onComplete(this.state.clearAssignments)
    this.props.onDismissed()
  }

  private onDismissed = () => {
    this.props.onComplete(undefined)
    this.props.onDismissed()
  }

  public render() {
    const { account, repositoryCount } = this.props
    return (
      <ModalHost
        id="confirm-account-sign-out"
        onDismissed={this.onDismissed}
        onSubmit={this.onSubmit}
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Flex className="dialog-header" style={dialogStyles.header}>
              <Typography.Title
                id={headingId}
                level={4}
                style={dialogStyles.heading}
              >{`要退出账户 @${account.login} 吗？`}</Typography.Title>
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
                  {account.friendlyEndpoint} 上有 {repositoryCount}{' '}
                  个仓库已关联账户 @{account.login}。
                </p>
                <p>
                  保留关联后，重新登录时这些仓库会继续使用此账户。解除关联后，下次使用这些仓库时需要重新选择账户。
                </p>
                <Checkbox
                  className="checkbox-component"
                  checked={this.state.clearAssignments}
                  onChange={event => this.onChange(event.target.checked)}
                >
                  解除这些仓库与此账户的关联
                </Checkbox>
              </Flex>
              <Flex className="dialog-footer" style={dialogStyles.footer}>
                <Button htmlType="reset">取消</Button>
                <Button type="primary" htmlType="submit">
                  退出登录
                </Button>
              </Flex>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }
}

import { Button, Flex, Form, Spin, Typography } from 'antd'
import { dialogStyles, formStyles } from '../lib/antd-theme'
import { ModalHost } from '../window/modal-host'

import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { cancelOnSubmit, confirmAction } from '../dialog/form-actions'
import * as React from 'react'

import { Repository } from '../../models/repository'
import { Branch } from '../../models/branch'
import { Dispatcher } from '../dispatcher'

import { UncommittedChangesStrategy } from '../../models/uncommitted-changes-strategy'

interface IOverwriteStashProps {
  readonly dispatcher: Dispatcher
  readonly repository: Repository
  readonly branchToCheckout: Branch | null
  readonly onDismissed: () => void
}

interface IOverwriteStashState {
  readonly isLoading: boolean
}

/**
 * Dialog that alerts user that their stash will be overwritten
 */
export class OverwriteStash extends React.Component<
  IOverwriteStashProps,
  IOverwriteStashState
> {
  public constructor(props: IOverwriteStashProps) {
    super(props)
    this.state = { isLoading: false }
  }

  public render() {
    return (
      <ModalHost
        id="overwrite-stash"
        onDismissed={this.props.onDismissed}
        onSubmit={this.onSubmit}
        role="alertdialog"
        ariaDescribedBy="overwrite-stash-warning-message"
        className="warning"
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Flex className="dialog-header" style={dialogStyles.header}>
              <Typography.Title
                id={headingId}
                level={4}
                style={dialogStyles.heading}
              >
                覆盖现有贮藏？
              </Typography.Title>
              {this.state.isLoading && <Spin size="small" />}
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
              <fieldset
                disabled={this.state.isLoading}
                style={formStyles.fieldset}
              >
                <Flex
                  className="dialog-content"
                  vertical
                  style={dialogStyles.body}
                >
                  <div
                    id="overwrite-stash-warning-message"
                    className="row-component stash-overwrite-notice"
                  >
                    当前更改将覆盖此分支上已贮藏的更改。确定要继续吗？
                  </div>
                </Flex>
                <Flex
                  className="dialog-footer button-group destructive"
                  style={dialogStyles.footer}
                >
                  <Button htmlType="submit" onClickCapture={cancelOnSubmit}>
                    取消
                  </Button>
                  <Button type="primary" onClick={confirmAction}>
                    覆盖
                  </Button>
                </Flex>
              </fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private onSubmit = async () => {
    const { dispatcher, repository, branchToCheckout, onDismissed } = this.props
    this.setState({ isLoading: true })

    try {
      if (branchToCheckout !== null) {
        const strategy = UncommittedChangesStrategy.StashOnCurrentBranch
        await dispatcher.checkoutBranch(repository, branchToCheckout, strategy)
      } else {
        await dispatcher.createStashForCurrentBranch(repository, false)
      }
    } finally {
      this.setState({ isLoading: false })
    }

    onDismissed()
  }
}

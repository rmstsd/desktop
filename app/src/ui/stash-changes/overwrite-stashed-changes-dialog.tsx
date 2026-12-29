import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'
import { Spinner } from '../lib/antd-ui/spinner'

import { Modal } from '../lib/antd-ui/modal'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button } from '../lib/antd-ui/button'
import {
  cancelOnSubmit,
  interceptFormClick,
  confirmAction,
} from '../dialog/form-actions'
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
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                覆盖现有贮藏？
              </Modal.Heading>
              {this.state.isLoading && <Spinner className="icon" size="sm" />}
              <Button
                variant="ghost"
                size="sm"
                className="close"
                onPress={dismiss}
              >
                <span className="sr-only">关闭</span>
                <Octicon symbol={closeIcon} />
              </Button>
            </Modal.Header>
            <Form onSubmit={submit} onReset={dismiss}>
              <Fieldset
                render={props => (
                  <fieldset {...props} disabled={this.state.isLoading} />
                )}
              >
                <Modal.Body className="dialog-content">
                  <div
                    id="overwrite-stash-warning-message"
                    className="row-component stash-overwrite-notice"
                  >
                    当前更改将覆盖此分支上已贮藏的更改。确定要继续吗？
                  </div>
                </Modal.Body>
                <Modal.Footer className="dialog-footer">
                  <ButtonGroup className="button-group destructive">
                    <Button
                      variant="secondary"
                      className="button-component"
                      type="submit"
                      render={interceptFormClick(cancelOnSubmit)}
                    >
                      取消
                    </Button>
                    <Button
                      variant="primary"
                      className="button-component"
                      type="button"
                      onClick={confirmAction}
                    >
                      覆盖
                    </Button>
                  </ButtonGroup>
                </Modal.Footer>
              </Fieldset>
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

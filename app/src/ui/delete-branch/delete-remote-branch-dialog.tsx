import { Chip } from '../lib/antd-ui/chip'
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

import { Dispatcher } from '../dispatcher'
import { Repository } from '../../models/repository'
import { Branch } from '../../models/branch'



interface IDeleteRemoteBranchProps {
  readonly dispatcher: Dispatcher
  readonly repository: Repository
  readonly branch: Branch
  readonly onDismissed: () => void
  readonly onDeleted: (repository: Repository) => void
}
interface IDeleteRemoteBranchState {
  readonly isDeleting: boolean
}
export class DeleteRemoteBranch extends React.Component<
  IDeleteRemoteBranchProps,
  IDeleteRemoteBranchState
> {
  public constructor(props: IDeleteRemoteBranchProps) {
    super(props)

    this.state = {
      isDeleting: false,
    }
  }

  public render() {
    return (
      <ModalHost
        id="delete-branch"
        onDismissed={this.props.onDismissed}
        onSubmit={this.deleteBranch}
        role="alertdialog"
        ariaDescribedBy="delete-branch-confirmation-message"
        className="warning delete-remote-branch-dialog"
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                删除远程分支
              </Modal.Heading>
              {this.state.isDeleting && <Spinner className="icon" size="sm" />}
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
                  <fieldset {...props} disabled={this.state.isDeleting} />
                )}
              >
                <Modal.Body className="dialog-content">
                  <div
                    className="delete-remote-branch-confirmation"
                    id="delete-branch-confirmation-message"
                  >
                    <p>
                      确定要删除远程分支 <Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>{this.props.branch.name}</Chip>{' '}
                      吗？
                    </p>
                    <p>此操作无法撤销。</p>

                    <p>
                      删除远程分支不会删除本地分支，但可能影响使用该分支的其他协作者。
                    </p>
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
                      删除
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

  private deleteBranch = async () => {
    const { dispatcher, repository, branch } = this.props

    this.setState({ isDeleting: true })

    await dispatcher.deleteRemoteBranch(repository, branch)
    this.props.onDeleted(repository)

    this.props.onDismissed()
  }
}

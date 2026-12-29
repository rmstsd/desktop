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


import { Repository } from '../../models/repository'

interface IConfirmRemoveRepositoryProps {
  /** The repository to be removed */
  readonly repository: Repository

  /** The action to execute when the user confirms */
  readonly onConfirmation: (
    repo: Repository,
    deleteRepoFromDisk: boolean
  ) => Promise<void>

  /** The action to execute when the user cancels */
  readonly onDismissed: () => void
}

interface IConfirmRemoveRepositoryState {
  readonly deleteRepoFromDisk: boolean
  readonly isRemovingRepository: boolean
}

export class ConfirmRemoveRepository extends React.Component<
  IConfirmRemoveRepositoryProps,
  IConfirmRemoveRepositoryState
> {
  public constructor(props: IConfirmRemoveRepositoryProps) {
    super(props)

    this.state = {
      deleteRepoFromDisk: false,
      isRemovingRepository: false,
    }
  }

  private onSubmit = async () => {
    this.setState({ isRemovingRepository: true })

    await this.props.onConfirmation(
      this.props.repository,
      this.state.deleteRepoFromDisk
    )

    this.props.onDismissed()
  }

  public render() {
    const isRemovingRepository = this.state.isRemovingRepository

    return (
      <ModalHost
        id="confirm-remove-repository"
        key="remove-repository-confirmation"
        onDismissed={this.props.onDismissed}
        onSubmit={this.onSubmit}
        dismissDisabled={isRemovingRepository}
        className="warning"
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                移除仓库
              </Modal.Heading>
              {isRemovingRepository && <Spinner className="icon" size="sm" />}
              {!isRemovingRepository && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="close"
                  onPress={dismiss}
                >
                  <span className="sr-only">关闭</span>
                  <Octicon symbol={closeIcon} />
                </Button>
              )}
            </Modal.Header>
            <Form onSubmit={submit} onReset={dismiss}>
              <Fieldset
                render={props => (
                  <fieldset {...props} disabled={isRemovingRepository} />
                )}
              >
                <Modal.Body className="dialog-content">
                  <p>
                    确定要从 GitHub Desktop 中移除仓库“
                    {this.props.repository.name}”吗？
                  </p>
                  <div className="description remove-repository-location">
                    <p>仓库的本地路径</p>
                    <p>
                      <Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>{this.props.repository.path}</Chip>
                    </p>
                  </div>

                  {/* <div>
            <Checkbox
              label={`同时将本地仓库移至${TrashNameLabel}`}
              value={
                this.state.deleteRepoFromDisk
                  ? CheckboxValue.On
                  : CheckboxValue.Off
              }
              onChange={this.onConfirmRepositoryDeletion}
            />
          </div> */}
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
                      移除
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

  private onConfirmRepositoryDeletion = (
    event: React.FormEvent<HTMLInputElement>
  ) => {
    const value = event.currentTarget.checked

    this.setState({ deleteRepoFromDisk: value })
  }
}

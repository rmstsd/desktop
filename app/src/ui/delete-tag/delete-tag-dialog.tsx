import { Button } from 'antd'
import { Chip } from '../lib/antd-ui/chip'
import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'
import { Spinner } from '../lib/antd-ui/spinner'

import { Modal } from '../lib/antd-ui/modal'
import { cancelOnSubmit, confirmAction } from '../dialog/form-actions'
import * as React from 'react'

import { Dispatcher } from '../dispatcher'
import { Repository } from '../../models/repository'



interface IDeleteTagProps {
  readonly dispatcher: Dispatcher
  readonly repository: Repository
  readonly tagName: string
  readonly onDismissed: () => void
}

interface IDeleteTagState {
  readonly isDeleting: boolean
}

export class DeleteTag extends React.Component<
  IDeleteTagProps,
  IDeleteTagState
> {
  public constructor(props: IDeleteTagProps) {
    super(props)

    this.state = {
      isDeleting: false,
    }
  }

  public render() {
    return (
      <ModalHost
        id="delete-tag"
        onDismissed={this.props.onDismissed}
        onSubmit={this.DeleteTag}
        role="alertdialog"
        ariaDescribedBy="delete-tag-confirmation"
        className="warning"
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                删除标签
              </Modal.Heading>
              {this.state.isDeleting && <Spinner className="icon" size="sm" />}
              <Button
                type="text"
                size="small"
                className="close"
                onClick={dismiss}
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
                  <p id="delete-tag-confirmation">
                    确定要删除标签 <Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>{this.props.tagName}</Chip> 吗？
                  </p>
                </Modal.Body>
                <Modal.Footer className="dialog-footer button-group destructive">
                  <Button htmlType="submit" onClickCapture={cancelOnSubmit}>
                    取消
                  </Button>
                  <Button type="primary" onClick={confirmAction}>删除</Button>
                </Modal.Footer>
              </Fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private DeleteTag = async () => {
    const { dispatcher, repository, tagName } = this.props

    this.setState({ isDeleting: true })

    await dispatcher.deleteTag(repository, tagName)
    this.props.onDismissed()
  }
}

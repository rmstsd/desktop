import { Button } from 'antd'
import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { Modal } from '../lib/antd-ui/modal'
import { cancelOnSubmit, confirmAction } from '../dialog/form-actions'
import * as React from 'react'

import { DialogPathList } from '../lib/dialog-path-list'

import { UnknownAuthor } from '../../models/author'

interface IUnknownAuthorsProps {
  readonly authors: ReadonlyArray<UnknownAuthor>
  readonly onCommit: () => void
  readonly onDismissed: () => void
}

/**
 * Don't list more than this number of authors.
 */
const MaxAuthorsToList = 10

/** A component to confirm commit when unknown co-authors were added. */
export class UnknownAuthors extends React.Component<IUnknownAuthorsProps> {
  public constructor(props: IUnknownAuthorsProps) {
    super(props)
  }

  public render() {
    return (
      <ModalHost
        id="unknown-authors"
        onDismissed={this.props.onDismissed}
        onSubmit={this.commit}
        className="warning"
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                未找到共同作者
              </Modal.Heading>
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
              <Fieldset>
                <Modal.Body className="dialog-content">
                  {this.renderAuthorList()}
                </Modal.Body>

                <Modal.Footer className="dialog-footer button-group destructive">
                  <Button htmlType="submit" onClickCapture={cancelOnSubmit}>
                    取消
                  </Button>
                  <Button type="primary" onClick={confirmAction}>仍然提交</Button>
                </Modal.Footer>
              </Fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private renderAuthorList() {
    if (this.props.authors.length > MaxAuthorsToList) {
      return (
        <p>
          未找到 {this.props.authors.length}{' '}
          位用户，无法将他们添加为本次提交的共同作者。仍要提交吗？
        </p>
      )
    } else {
      return (
        <div className="unknown-authors-notice">
          <p>
            未找到以下用户，无法将他们添加为本次提交的共同作者。仍要提交吗？
          </p>
          <DialogPathList
            className="unknown-author-list"
            items={this.props.authors.map(author => author.username)}
          />
        </div>
      )
    }
  }

  private commit = async () => {
    this.props.onCommit()
    this.props.onDismissed()
  }
}

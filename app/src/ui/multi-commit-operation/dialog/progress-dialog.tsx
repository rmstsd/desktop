import { ModalHost } from '../../window/modal-host'
import { Form } from '../../lib/antd-ui/form'
import { Fieldset } from '../../lib/antd-ui/fieldset'

import { ProgressBar } from '../../lib/antd-ui/progress-bar'
import { Modal } from '../../lib/antd-ui/modal'

import * as React from 'react'
import { formatRebaseValue } from '../../../lib/rebase'
import { RichText } from '../../lib/rich-text'

import { Octicon } from '../../octicons'
import * as octicons from '../../octicons/octicons.generated'
import { IMultiCommitOperationProgress } from '../../../models/progress'

interface IProgressDialogProps {
  /**
   * This is expected to be capitalized.
   *
   * Examples:
   *  - Rebase
   *  - Cherry-pick
   *  - Squash
   *  - Reorder
   */
  readonly operation: string
  readonly progress: IMultiCommitOperationProgress
}

export class ProgressDialog extends React.Component<IProgressDialogProps> {
  public render() {
    const { progress, operation } = this.props
    const { position, totalCommitCount, value, currentCommitSummary } = progress

    const progressValue = formatRebaseValue(value)
    return (
      <ModalHost id="multi-commit-progress" dismissDisabled>
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading
                level={1}
                id={headingId}
              >{`${operation} in progress`}</Modal.Heading>
            </Modal.Header>
            <Form onSubmit={submit} onReset={dismiss}>
              <Fieldset>
                <Modal.Body className="dialog-content">
                  <div className="multi-commit-progress-content">
                    <ProgressBar
                      value={progressValue}
                      maxValue={1}
                      isIndeterminate={progressValue == null}
                    >
                      <ProgressBar.Track>
                        <ProgressBar.Fill />
                      </ProgressBar.Track>
                    </ProgressBar>

                    <div className="details multi-commit-progress-details">
                      <div className="green-circle">
                        <Octicon symbol={octicons.check} />
                      </div>
                      <div className="summary">
                        <div className="message">
                          Commit {position} of {totalCommitCount}
                        </div>
                        <div className="detail">
                          <RichText text={currentCommitSummary || ''} />
                        </div>
                      </div>
                    </div>
                  </div>
                </Modal.Body>
              </Fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }
}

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
import { interceptFormClick } from '../dialog/form-actions'
import * as React from 'react'
import { Dispatcher } from '../dispatcher'
import { Branch } from '../../models/branch'

import { Repository } from '../../models/repository'


interface IPushBranchCommitsProps {
  readonly dispatcher: Dispatcher
  readonly repository: Repository
  readonly branch: Branch
  readonly onConfirm: (repository: Repository, branch: Branch) => void
  readonly onDismissed: () => void

  /**
   * Used to show the number of commits a branch is ahead by.
   * If this value is undefined, component defaults to publish view.
   */
  readonly unPushedCommits?: number
}

interface IPushBranchCommitsState {
  /**
   * A value indicating whether we're currently working on publishing
   * or pushing the branch to the remote. This value is used to tell
   * the dialog to apply the loading and disabled state which adds a
   * spinner and disables form controls for the duration of the operation.
   */
  readonly isPushingOrPublishing: boolean
}

/**
 * Simple type guard which allows us to substitute the non-obvious
 * this.props.unPushedCommits === undefined checks with
 * renderPublishView(this.props.unPushedCommits).
 */
function renderPublishView(
  unPushedCommits: number | undefined
): unPushedCommits is undefined {
  return unPushedCommits === undefined
}

/**
 * This component gets shown if the user attempts to open a PR with
 * a) An un-published branch
 * b) A branch that is ahead of its base branch
 *
 * In both cases, this asks the user if they'd like to push/publish the branch.
 * If they confirm we push/publish then open the PR page on dotcom.
 */
export class PushBranchCommits extends React.Component<
  IPushBranchCommitsProps,
  IPushBranchCommitsState
> {
  public constructor(props: IPushBranchCommitsProps) {
    super(props)

    this.state = { isPushingOrPublishing: false }
  }

  public render() {
    return (
      <ModalHost
        className="push-branch-commits-dialog"
        id="push-branch-commits"
        key="push-branch-commits"
        onDismissed={this.props.onDismissed}
        onSubmit={this.onSubmit}
        role="alertdialog"
        ariaDescribedBy="push-branch-commits-title push-branch-commits-message"
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                {this.renderDialogTitle()}
              </Modal.Heading>
              {this.state.isPushingOrPublishing && (
                <Spinner className="icon" size="sm" />
              )}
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
                  <fieldset
                    {...props}
                    disabled={this.state.isPushingOrPublishing}
                  />
                )}
              >
                {this.renderDialogContent()}

                <Modal.Footer className="dialog-footer">
                  {this.renderButtonGroup()}
                </Modal.Footer>
              </Fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private renderDialogContent() {
    if (renderPublishView(this.props.unPushedCommits)) {
      return (
        <Modal.Body className="dialog-content">
          <p id="push-branch-commits-title">创建拉取请求前需要先发布分支。</p>
          <p id="push-branch-commits-message">
            要立即发布 <Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>{this.props.branch.name}</Chip> 并创建拉取请求吗？
          </p>
        </Modal.Body>
      )
    }

    return (
      <Modal.Body className="dialog-content">
        <p id="push-branch-commits-title">
          还有 {this.props.unPushedCommits} 个本地提交尚未推送到远程仓库。
        </p>
        <p id="push-branch-commits-message">
          要在创建拉取请求之前将更改推送到 <Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>{this.props.branch.name}</Chip>{' '}
          吗？
        </p>
      </Modal.Body>
    )
  }

  private renderDialogTitle() {
    if (renderPublishView(this.props.unPushedCommits)) {
      return '发布分支？'
    }

    return '推送本地更改？'
  }

  private renderButtonGroup() {
    if (renderPublishView(this.props.unPushedCommits)) {
      return (
        <ButtonGroup className="button-group">
          <Button variant="secondary" className="button-component" type="reset">
            取消
          </Button>
          <Button variant="primary" className="button-component" type="submit">
            发布分支
          </Button>
        </ButtonGroup>
      )
    }

    return (
      <ButtonGroup className="button-group">
        <Button
          variant="secondary"
          className="button-component"
          type="reset"
          render={interceptFormClick(this.onCreateWithoutPushButtonClick)}
        >
          不推送，直接创建
        </Button>
        <Button variant="primary" className="button-component" type="submit">
          推送提交
        </Button>
      </ButtonGroup>
    )
  }

  private onCreateWithoutPushButtonClick = (
    e: React.MouseEvent<HTMLButtonElement>
  ) => {
    e.preventDefault()
    this.props.onConfirm(this.props.repository, this.props.branch)
    this.props.onDismissed()
  }

  private onSubmit = async () => {
    const { repository, branch } = this.props

    this.setState({ isPushingOrPublishing: true })

    try {
      await this.props.dispatcher.push(repository)
    } finally {
      this.setState({ isPushingOrPublishing: false })
    }

    this.props.onConfirm(repository, branch)
    this.props.onDismissed()
  }
}

import { Button, Flex, Form, Progress, Spin, Typography } from 'antd'
import { dialogStyles, formStyles } from '../lib/antd-theme'
import { ModalHost } from '../window/modal-host'

import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { openExternalLink } from '../lib/open-external-link'

import * as React from 'react'

import { Account } from '../../models/account'
import { getHTMLURL } from '../../lib/api'

import type { Progress as RepositoryProgress } from '../../models/progress'

interface ICreateTutorialRepositoryDialogProps {
  /**
   * The GitHub.com, or GitHub Enterprise account that will
   * be the owner of the tutorial repository.
   */
  readonly account: Account

  /**
   * Event triggered when the dialog is dismissed by the user in the
   * ways described in the Dialog component's dismissable prop.
   */
  readonly onDismissed: () => void

  /**
   * Called when the user has indicated that the tutorial repository
   * should be created
   *
   * @param account The account (and thereby the GitHub host) under
   *                which the repository is to be created
   */
  readonly onCreateTutorialRepository: (account: Account) => void

  /**
   * The current progress in creating the tutorial repository. Undefined
   * until the creation process starts.
   */
  readonly progress?: RepositoryProgress
}

/**
 * A dialog component responsible for initializing, publishing, and adding
 * a tutorial repository to the application.
 */
export class CreateTutorialRepositoryDialog extends React.Component<ICreateTutorialRepositoryDialogProps> {
  public onSubmit = () =>
    this.props.onCreateTutorialRepository(this.props.account)

  private renderProgress() {
    const { progress } = this.props

    if (progress === undefined) {
      return null
    }

    const description = progress.description ? (
      <div className="description tutorial-repository-progress-description">
        {progress.description}
      </div>
    ) : null

    return (
      <div className="progress-container tutorial-repository-progress">
        <div className="tutorial-repository-progress-title">
          {progress.title}
        </div>
        <Progress
          percent={progress.value == null ? 50 : progress.value * 100}
          showInfo={false}
          size="small"
          status={progress.value == null ? 'active' : 'normal'}
        />
        {description}
      </div>
    )
  }

  public render() {
    const { account, progress } = this.props
    const loading = progress !== undefined

    return (
      <ModalHost
        className="tutorial-repository-dialog"
        id="create-tutorial-repository-dialog"
        onDismissed={this.props.onDismissed}
        onSubmit={this.onSubmit}
        dismissDisabled={loading}
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Flex className="dialog-header" style={dialogStyles.header}>
              <Typography.Title
                id={headingId}
                level={4}
                style={dialogStyles.heading}
              >
                开始入门教程
              </Typography.Title>
              {loading && <Spin size="small" />}
              {!loading && (
                <Button
                  type="text"
                  size="small"
                  className="close"
                  onClick={dismiss}
                >
                  <span className="sr-only">关闭</span>
                  <Octicon symbol={closeIcon} />
                </Button>
              )}
            </Flex>
            <Form layout="vertical" onFinish={() => submit()} onReset={dismiss}>
              <fieldset disabled={loading} style={formStyles.fieldset}>
                <Flex
                  className="dialog-content"
                  vertical
                  style={dialogStyles.body}
                >
                  <div className="tutorial-repository-creation-summary">
                    这会在本机创建一个仓库，并将其推送到账户{' '}
                    <em>@{this.props.account.login}</em>（
                    <Typography.Link
                      href={getHTMLURL(account.endpoint)}
                      onClick={openExternalLink}
                    >
                      {account.friendlyEndpoint}
                    </Typography.Link>
                    ）。此仓库仅对你可见，不会公开显示。
                  </div>
                  {this.renderProgress()}
                </Flex>
                <Flex className="dialog-footer" style={dialogStyles.footer}>
                  <Button htmlType="reset">取消</Button>
                  <Button type="primary" htmlType="submit">
                    继续
                  </Button>
                </Flex>
              </fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }
}

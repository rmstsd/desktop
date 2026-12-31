import { Button, Flex, Form, Input, Tabs, Typography } from 'antd'
import { dialogStyles, formStyles } from '../lib/antd-theme'
import { ModalHost } from '../window/modal-host'

import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { showEditMenu } from '../lib/edit-menu'

import * as React from 'react'
import { Dispatcher } from '../dispatcher'

import { formatPath } from '../../lib/path'
import { CLIAction } from '../../lib/cli-action'
import { assertNever } from '../../lib/fatal-error'

/** The CLI action kinds available to dispatch, in tab order. */
const tabs: ReadonlyArray<CLIAction['kind']> = ['open-repository', 'clone-url']

interface ITestCLIActionDialogProps {
  readonly dispatcher: Dispatcher

  /**
   * Event triggered when the dialog is dismissed by the user in the
   * ways described in the Dialog component's dismissible prop.
   */
  readonly onDismissed: () => void
}

interface ITestCLIActionDialogState {
  /** The index of the currently selected tab (see `tabs`). */
  readonly selectedTabIndex: number

  /** The path for the 'open-repository' action. */
  readonly path: string

  /** The url for the 'clone-url' action. */
  readonly url: string

  /** The optional branch for the 'clone-url' action. */
  readonly branch: string
}

/**
 * A development-only dialog that lets the user dispatch any of the CLI actions
 * (the same actions that are dispatched when invoking Desktop from the command
 * line). Each tab corresponds to one of the `CLIAction` discriminated union
 * members and exposes text inputs matching that member's properties.
 */
export class TestCLIActionDialog extends React.Component<
  ITestCLIActionDialogProps,
  ITestCLIActionDialogState
> {
  public constructor(props: ITestCLIActionDialogProps) {
    super(props)

    this.state = {
      selectedTabIndex: 0,
      path: '',
      url: '',
      branch: '',
    }
  }

  public render() {
    return (
      <ModalHost
        id="test-cli-action"
        onDismissed={this.props.onDismissed}
        onSubmit={this.onSubmit}
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Flex className="dialog-header" style={dialogStyles.header}>
              <Typography.Title
                id={headingId}
                level={4}
                style={dialogStyles.heading}
              >
                执行命令行操作
              </Typography.Title>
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
              <Tabs
                className="tabbed-content desktop-tabs"
                size="small"
                activeKey={String(this.state.selectedTabIndex)}
                onChange={key => this.onTabClicked(Number(key))}
                items={[
                  { key: '0', label: '打开仓库' },
                  { key: '1', label: '通过 URL 克隆' },
                ]}
              />

              <Flex
                className="dialog-content"
                vertical
                style={dialogStyles.body}
              >
                {this.renderActiveTab()}
              </Flex>

              <Flex className="dialog-footer" style={dialogStyles.footer}>
                <Button htmlType="reset">取消</Button>
                <Button
                  type="primary"
                  htmlType="submit"
                  disabled={!this.isActionValid()}
                >
                  执行
                </Button>
              </Flex>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private renderActiveTab() {
    const kind = tabs[this.state.selectedTabIndex]

    switch (kind) {
      case 'open-repository':
        return (
          <div className="row-component cli-repository-path-field">
            <Form.Item
              layout="vertical"
              label="仓库路径"
              htmlFor="test-cli-action-dialog-path"
              style={formStyles.item}
            >
              <Input
                placeholder="输入本地仓库路径"
                spellCheck={false}
                onContextMenu={showEditMenu}
                autoFocus
                value={formatPath(this.state.path)}
                onChange={event =>
                  this.onPathChanged(event.currentTarget.value)
                }
                id="test-cli-action-dialog-path"
              />
            </Form.Item>
          </div>
        )
      case 'clone-url':
        return (
          <>
            <div className="row-component cli-clone-url-field">
              <Form.Item
                layout="vertical"
                label="仓库 URL"
                htmlFor="test-cli-action-dialog-url"
                style={formStyles.item}
              >
                <Input
                  placeholder="https://github.com/desktop/desktop"
                  spellCheck={false}
                  onContextMenu={showEditMenu}
                  autoFocus
                  value={this.state.url}
                  onChange={event =>
                    this.onUrlChanged(event.currentTarget.value)
                  }
                  id="test-cli-action-dialog-url"
                />
              </Form.Item>
            </div>
            <div className="row-component cli-branch-field">
              <Form.Item
                layout="vertical"
                label="分支（可选）"
                htmlFor="test-cli-action-dialog-branch"
                style={formStyles.item}
              >
                <Input
                  placeholder="main"
                  spellCheck={false}
                  onContextMenu={showEditMenu}
                  value={this.state.branch}
                  onChange={event =>
                    this.onBranchChanged(event.currentTarget.value)
                  }
                  id="test-cli-action-dialog-branch"
                />
              </Form.Item>
            </div>
          </>
        )
      default:
        return assertNever(kind, `Unknown CLI action kind: ${kind}`)
    }
  }

  private getAction(): CLIAction | null {
    const kind = tabs[this.state.selectedTabIndex]

    switch (kind) {
      case 'open-repository': {
        const path = this.state.path.trim()
        return path.length === 0 ? null : { kind, path }
      }
      case 'clone-url': {
        const url = this.state.url.trim()
        const branch = this.state.branch.trim()
        return url.length === 0
          ? null
          : { kind, url, branch: branch.length === 0 ? undefined : branch }
      }
      default:
        return assertNever(kind, `Unknown CLI action kind: ${kind}`)
    }
  }

  private isActionValid() {
    return this.getAction() !== null
  }

  private onTabClicked = (selectedTabIndex: number) => {
    this.setState({ selectedTabIndex })
  }

  private onPathChanged = (path: string) => {
    this.setState({ path })
  }

  private onUrlChanged = (url: string) => {
    this.setState({ url })
  }

  private onBranchChanged = (branch: string) => {
    this.setState({ branch })
  }

  private onSubmit = async () => {
    const action = this.getAction()

    if (action !== null) {
      await this.props.dispatcher.dispatchCLIAction(action)
    }

    this.props.onDismissed()
  }
}

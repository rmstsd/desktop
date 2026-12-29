import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { Tabs } from '../lib/antd-ui/tabs'
import { Label } from '../lib/antd-ui/label'
import { showEditMenu } from '../lib/edit-menu'
import { TextField } from '../lib/antd-ui/textfield'
import { Input } from '../lib/antd-ui/input'
import { Modal } from '../lib/antd-ui/modal'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button } from '../lib/antd-ui/button'
import * as React from 'react'
import { Dispatcher } from '../dispatcher'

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
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                Dispatch CLI Action
              </Modal.Heading>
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
              <Fieldset>
                <Tabs
                  className="desktop-tabs"
                  orientation="horizontal"
                  selectedKey={this.state.selectedTabIndex}
                  onSelectionChange={key => this.onTabClicked(Number(key))}
                >
                  <Tabs.List className="tab-bar tabs">
                    <Tabs.Tab id={0} className="tab-bar-item">
                      <span>Open repository</span>
                    </Tabs.Tab>
                    <Tabs.Tab id={1} className="tab-bar-item">
                      <span>Clone URL</span>
                    </Tabs.Tab>
                  </Tabs.List>
                </Tabs>

                <Modal.Body className="dialog-content">
                  {this.renderActiveTab()}
                </Modal.Body>

                <Modal.Footer className="dialog-footer">
                  <ButtonGroup className="button-group">
                    <Button
                      variant="secondary"
                      className="button-component"
                      type="reset"
                    >
                      取消
                    </Button>
                    <Button
                      variant="primary"
                      className="button-component"
                      type="submit"
                      isDisabled={!this.isActionValid()}
                    >
                      Dispatch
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

  private renderActiveTab() {
    const kind = tabs[this.state.selectedTabIndex]

    switch (kind) {
      case 'open-repository':
        return (
          <div className="row-component cli-repository-path-field">
            <TextField
              className="text-box-component"
              onChange={this.onPathChanged}
              autoFocus
              value={this.state.path}
            >
              <Label>Path</Label>
              <Input
                placeholder="/path/to/repository"
                spellCheck={false}
                onContextMenu={showEditMenu}
              />
            </TextField>
          </div>
        )
      case 'clone-url':
        return (
          <>
            <div className="row-component cli-clone-url-field">
              <TextField
                className="text-box-component"
                onChange={this.onUrlChanged}
                autoFocus
                value={this.state.url}
              >
                <Label>URL</Label>
                <Input
                  placeholder="https://github.com/desktop/desktop"
                  spellCheck={false}
                  onContextMenu={showEditMenu}
                />
              </TextField>
            </div>
            <div className="row-component cli-branch-field">
              <TextField
                className="text-box-component"
                onChange={this.onBranchChanged}
                value={this.state.branch}
              >
                <Label>Branch (optional)</Label>
                <Input
                  placeholder="main"
                  spellCheck={false}
                  onContextMenu={showEditMenu}
                />
              </TextField>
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

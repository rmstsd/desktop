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
import * as React from 'react'

import { Branch, BranchType } from '../../models/branch'
import { Repository } from '../../models/repository'
import { Dispatcher } from '../dispatcher'

import { RefNameTextBox } from '../lib/ref-name-text-box'

import { BranchAutocompletionProvider } from '../autocompletion/branch-autocompletion-provider'
import memoizeOne from 'memoize-one'
import { RepositoryPath } from '../lib/repository-path'

import { sanitizedRefName } from '../../lib/sanitize-ref-name'

interface IAddWorktreeDialogProps {
  readonly repository: Repository
  readonly dispatcher: Dispatcher
  readonly onDismissed: () => void
  readonly initialBranchName?: string
  readonly initialWorktreeName?: string
  readonly allBranches: ReadonlyArray<Branch>
}

interface IAddWorktreeDialogState {
  readonly fullPath: string | null
  readonly worktreeName: string
  readonly branchName: string
  readonly creating: boolean
}

export class AddWorktreeDialog extends React.Component<
  IAddWorktreeDialogProps,
  IAddWorktreeDialogState
> {
  private getAutocompletionProvider = memoizeOne(
    (branches: ReadonlyArray<Branch>) =>
      new BranchAutocompletionProvider(branches)
  )

  public constructor(props: IAddWorktreeDialogProps) {
    super(props)

    this.state = {
      fullPath: null,
      worktreeName: '',
      branchName: props.initialBranchName ?? '',
      creating: false,
    }
  }

  private onFullPathChanged = (fullPath: string | null) => {
    this.setState({ fullPath })
  }

  private onWorktreeNameChanged = (worktreeName: string) => {
    this.setState({ worktreeName })
  }

  private onBranchNameChanged = (branchName: string) => {
    this.setState({ branchName })
  }

  /**
   * Returns the effective branch name to use. If the user has explicitly
   * entered a branch name, that is used. Otherwise, fall back to the
   * sanitized worktree name.
   */
  private getEffectiveBranchName(): string {
    const { branchName, worktreeName } = this.state
    if (branchName.length > 0) {
      return branchName
    }
    return sanitizedRefName(worktreeName)
  }

  private onSubmit = async () => {
    const { fullPath } = this.state

    if (fullPath === null) {
      return
    }

    const effectiveBranchName = this.getEffectiveBranchName()

    this.setState({ creating: true })

    const branch = this.props.allBranches.find(
      b => b.name === effectiveBranchName
    )

    const options =
      branch?.type === BranchType.Remote
        ? {
            createBranch: branch.nameWithoutRemote,
            commitish: branch.ref,
          }
        : branch !== undefined
          ? { commitish: branch.name }
          : { createBranch: effectiveBranchName }
    const created = await this.props.dispatcher.addWorktreeAndSwitch(
      this.props.repository,
      fullPath,
      options
    )
    this.setState(
      { creating: false },
      created ? this.props.onDismissed : undefined
    )
  }

  private renderBranchStatus() {
    const effectiveName = this.getEffectiveBranchName()

    if (effectiveName.length === 0) {
      return null
    }

    const branch = this.props.allBranches.find(b => b.name === effectiveName)

    if (!branch) {
      return null
    }

    return (
      <div className="row-component add-worktree-branch-status">
        <p className="branch-status-hint">
          {branch.type === BranchType.Remote ? (
            <>
              将检出远程分支 <Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>{effectiveName}</Chip>。
            </>
          ) : (
            <>
              将检出已有分支 <Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>{effectiveName}</Chip>。
            </>
          )}
        </p>
      </div>
    )
  }

  private renderPathMessage() {
    const { fullPath } = this.state
    if (fullPath === null) {
      return null
    }

    return (
      <div className="add-worktree-path-preview" id="add-worktree-path-msg">
        将在 <Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>{fullPath}</Chip> 创建工作树。
      </div>
    )
  }

  public render() {
    const disabled =
      this.state.fullPath === null ||
      this.state.creating ||
      this.getEffectiveBranchName().length === 0
    const branchPlaceholder = sanitizedRefName(this.state.worktreeName)

    return (
      <ModalHost
        className="add-worktree-dialog"
        id="add-worktree"
        onDismissed={this.props.onDismissed}
        onSubmit={this.onSubmit}
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                添加工作树
              </Modal.Heading>
              {this.state.creating && <Spinner className="icon" size="sm" />}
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
                <Modal.Body className="dialog-content">
                  <RepositoryPath
                    initialName={
                      this.props.initialWorktreeName ??
                      this.props.initialBranchName
                    }
                    onFullPathChanged={this.onFullPathChanged}
                    onNameChanged={this.onWorktreeNameChanged}
                    nameLabel="工作树名称"
                    namePlaceholder="工作树名称"
                    pathPlaceholder="工作树路径"
                  />

                  <div className="row-component add-worktree-branch-name">
                    <RefNameTextBox
                      label="分支名称"
                      placeholder={branchPlaceholder}
                      initialValue={this.state.branchName}
                      onValueChange={this.onBranchNameChanged}
                      autocompletionProvider={this.getAutocompletionProvider(
                        this.props.allBranches
                      )}
                    />
                  </div>
                  {this.renderBranchStatus()}
                </Modal.Body>

                <Modal.Footer className="dialog-footer">
                  {this.renderPathMessage()}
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
                      isDisabled={disabled}
                    >
                      创建工作树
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
}

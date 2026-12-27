import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { Modal } from '../lib/antd-ui/modal'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button } from '../lib/antd-ui/button'
import * as React from 'react'

import { Dispatcher } from '../dispatcher'
import { Repository } from '../../models/repository'
import { Branch } from '../../models/branch'

import { renderBranchHasRemoteWarning } from '../lib/branch-name-warnings'

import { RefNameTextBox } from '../lib/ref-name-text-box'
import { IAPIRepoRuleset } from '../../lib/api'
import { Account } from '../../models/account'
import {
  IBranchRuleError,
  checkBranchNameRules,
  renderBranchNameRuleError,
} from '../lib/branch-name-rule-validation'

interface IRenameBranchProps {
  readonly dispatcher: Dispatcher
  readonly onDismissed: () => void
  readonly repository: Repository
  readonly branch: Branch
  readonly accounts: ReadonlyArray<Account>
  readonly cachedRepoRulesets: ReadonlyMap<number, IAPIRepoRuleset>
}

interface IRenameBranchState {
  readonly newName: string
  readonly currentError: IBranchRuleError | null
}

export class RenameBranch extends React.Component<
  IRenameBranchProps,
  IRenameBranchState
> {
  private branchRulesDebounceId: number | null = null

  private readonly ERRORS_ID = 'rename-branch-name-errors'

  public constructor(props: IRenameBranchProps) {
    super(props)

    this.state = { newName: props.branch.name, currentError: null }
  }

  public componentDidMount() {
    // Validate the pre-filled branch name on dialog open so existing
    // rule violations are shown immediately.
    if (this.state.newName !== '') {
      this.checkBranchRules(this.state.newName)
    }
  }

  public componentWillUnmount() {
    if (this.branchRulesDebounceId !== null) {
      window.clearTimeout(this.branchRulesDebounceId)
    }
  }

  public render() {
    const disabled =
      this.state.newName.length === 0 ||
      (!!this.state.currentError && !this.state.currentError.isWarning)
    const hasError = !!this.state.currentError

    return (
      <ModalHost
        id="rename-branch"
        onDismissed={this.props.onDismissed}
        onSubmit={this.renameBranch}
        focusCloseButtonOnOpen
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                重命名分支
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
                <Modal.Body className="dialog-content">
                  {renderBranchHasRemoteWarning(this.props.branch)}
                  <RefNameTextBox
                    label="分支名称"
                    warningMessageVerb="重命名"
                    ariaDescribedBy={hasError ? this.ERRORS_ID : undefined}
                    initialValue={this.props.branch.name}
                    onValueChange={this.onNameChange}
                  />

                  {renderBranchNameRuleError(
                    this.state.currentError,
                    this.ERRORS_ID,
                    this.state.newName
                  )}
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
                      isDisabled={disabled}
                    >{`重命名 ${this.props.branch.name}`}</Button>
                  </ButtonGroup>
                </Modal.Footer>
              </Fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private onNameChange = (name: string) => {
    this.setState({ newName: name, currentError: null })

    if (this.branchRulesDebounceId !== null) {
      window.clearTimeout(this.branchRulesDebounceId)
    }

    if (name !== '') {
      this.branchRulesDebounceId = window.setTimeout(
        this.checkBranchRules,
        500,
        name
      )
    }
  }

  private checkBranchRules = async (branchName: string) => {
    if (
      this.state.newName !== branchName ||
      branchName === '' ||
      this.state.currentError !== null
    ) {
      return
    }

    const result = await checkBranchNameRules(
      branchName,
      this.props.accounts,
      this.props.repository,
      this.props.cachedRepoRulesets
    )

    // Make sure user branch name hasn't changed during async calls
    if (this.state.newName !== branchName) {
      return
    }

    if (result !== null) {
      this.setState({ currentError: result })
    }
  }

  private renameBranch = () => {
    this.props.dispatcher.renameBranch(
      this.props.repository,
      this.props.branch,
      this.state.newName
    )
    this.props.onDismissed()
  }
}

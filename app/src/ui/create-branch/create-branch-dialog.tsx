import { Chip } from '../lib/antd-ui/chip'
import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'
import { Spinner } from '../lib/antd-ui/spinner'

import { Link } from '../lib/antd-ui/link'
import { openExternalLink } from '../lib/open-external-link'
import { Radio } from '../lib/antd-ui/radio'
import { Label } from '../lib/antd-ui/label'
import { RadioGroup } from '../lib/antd-ui/radio-group'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { Modal } from '../lib/antd-ui/modal'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button } from '../lib/antd-ui/button'
import * as React from 'react'

import { Repository } from '../../models/repository'
import { Dispatcher } from '../dispatcher'
import { Branch, StartPoint } from '../../models/branch'



import { ForkLabel } from '../forks/fork-label'

import {
  TipState,
  IUnbornRepository,
  IDetachedHead,
  IValidBranch,
} from '../../models/tip'
import { assertNever } from '../../lib/fatal-error'
import { renderBranchNameExistsOnRemoteWarning } from '../lib/branch-name-warnings'
import { getStartPoint } from '../../lib/create-branch'

import { startTimer } from '../lib/timing'
import { GitHubRepository } from '../../models/github-repository'
import { RefNameTextBox } from '../lib/ref-name-text-box'
import { CommitOneLine } from '../../models/commit'
import { PopupType } from '../../models/popup'
import { RepositorySettingsTab } from '../repository-settings/repository-settings'
import { isRepositoryWithForkedGitHubRepository } from '../../models/repository'
import { IAPIRepoRuleset } from '../../lib/api'
import { Account } from '../../models/account'
import {
  IBranchRuleError,
  checkBranchNameRules,
  renderBranchNameRuleError,
} from '../lib/branch-name-rule-validation'

interface ICreateBranchProps {
  readonly repository: Repository
  readonly targetCommit?: CommitOneLine
  readonly upstreamGitHubRepository: GitHubRepository | null
  readonly accounts: ReadonlyArray<Account>
  readonly cachedRepoRulesets: ReadonlyMap<number, IAPIRepoRuleset>
  readonly dispatcher: Dispatcher
  readonly onBranchCreatedFromCommit?: () => void
  readonly onDismissed: () => void
  /**
   * If provided, the branch creation is handled by the given method.
   *
   * It is also responsible for dismissing the popup.
   */
  readonly createBranch?: (
    name: string,
    startPoint: string | null,
    noTrack: boolean
  ) => void
  readonly tip: IUnbornRepository | IDetachedHead | IValidBranch
  readonly defaultBranch: Branch | null
  readonly upstreamDefaultBranch: Branch | null
  readonly allBranches: ReadonlyArray<Branch>
  readonly initialName: string
  /**
   * If provided, use as the okButtonText
   */
  readonly okButtonText?: string

  /**
   * If provided, use as the header
   */
  readonly headerText?: string
}

interface ICreateBranchState {
  readonly currentError: IBranchRuleError | null
  readonly branchName: string
  readonly startPoint: StartPoint

  /**
   * Whether or not the dialog is currently creating a branch. This affects
   * the dialog loading state as well as the rendering of the branch selector.
   *
   * When the dialog is creating a branch we take the tip and defaultBranch
   * as they were in props at the time of creation and stick them in state
   * so that we can maintain the layout of the branch selection parts even
   * as the Tip changes during creation.
   *
   * Note: once branch creation has been initiated this value stays at true
   * and will never revert to being false. If the branch creation operation
   * fails this dialog will still be dismissed and an error dialog will be
   * shown in its place.
   */
  readonly isCreatingBranch: boolean

  /**
   * The tip of the current repository, captured from props at the start
   * of the create branch operation.
   */
  readonly tipAtCreateStart: IUnbornRepository | IDetachedHead | IValidBranch

  /**
   * The default branch of the current repository, captured from props at the
   * start of the create branch operation.
   */
  readonly defaultBranchAtCreateStart: Branch | null
}

/** The Create Branch component. */
export class CreateBranch extends React.Component<
  ICreateBranchProps,
  ICreateBranchState
> {
  private branchRulesDebounceId: number | null = null

  private readonly ERRORS_ID = 'branch-name-errors'

  public constructor(props: ICreateBranchProps) {
    super(props)

    this.state = {
      currentError: null,
      branchName: props.initialName,
      startPoint: getStartPoint(props, StartPoint.CurrentBranch),
      isCreatingBranch: false,
      tipAtCreateStart: props.tip,
      defaultBranchAtCreateStart: props.defaultBranch,
    }
  }

  public componentWillReceiveProps(nextProps: ICreateBranchProps) {
    if (!this.state.isCreatingBranch) {
      this.setState({
        startPoint: getStartPoint(nextProps, this.state.startPoint),
      })
    }

    if (nextProps.initialName.length > 0) {
      this.checkBranchRules(nextProps.initialName)
    }
  }

  public componentWillUnmount() {
    if (this.branchRulesDebounceId !== null) {
      window.clearTimeout(this.branchRulesDebounceId)
    }
  }

  private renderBranchSelection() {
    const tip = this.state.isCreatingBranch
      ? this.state.tipAtCreateStart
      : this.props.tip

    const tipKind = tip.kind
    const targetCommit = this.props.targetCommit

    if (targetCommit !== undefined) {
      return (
        <p>
          新分支将基于提交「{targetCommit.summary}」（
          {targetCommit.sha.substring(0, 7)}）创建。
        </p>
      )
    } else if (tip.kind === TipState.Detached) {
      return (
        <p>
          HEAD 处于分离状态，当前未检出任何分支。新分支将基于当前提交（
          {tip.currentSha.substring(0, 7)}）创建。
        </p>
      )
    } else if (tip.kind === TipState.Unborn) {
      return <p>当前分支还没有任何提交。新建分支会将当前分支重命名。</p>
    } else if (tip.kind === TipState.Valid) {
      if (
        this.props.upstreamGitHubRepository !== null &&
        this.props.upstreamDefaultBranch !== null
      ) {
        return this.renderForkBranchSelection(
          tip.branch.name,
          this.props.upstreamDefaultBranch
        )
      }

      const defaultBranch = this.state.isCreatingBranch
        ? this.state.defaultBranchAtCreateStart
        : this.props.defaultBranch

      return this.renderRegularBranchSelection(tip.branch.name, defaultBranch)
    } else {
      return assertNever(tip, `Unknown tip kind ${tipKind}`)
    }
  }

  private onBaseBranchChanged = (startPoint: StartPoint) => {
    this.setState({
      startPoint,
    })
  }

  public render() {
    const disabled =
      this.state.branchName.length <= 0 ||
      (!!this.state.currentError && !this.state.currentError.isWarning) ||
      /^\s*$/.test(this.state.branchName)
    const hasError = !!this.state.currentError

    return (
      <ModalHost
        className="create-branch-dialog"
        id="create-branch"
        onDismissed={this.props.onDismissed}
        onSubmit={this.createBranch}
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                {this.props.headerText ?? '新建分支'}
              </Modal.Heading>
              {this.state.isCreatingBranch && (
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
                  <fieldset {...props} disabled={this.state.isCreatingBranch} />
                )}
              >
                <Modal.Body className="dialog-content">
                  <RefNameTextBox
                    label="分支名称"
                    ariaDescribedBy={hasError ? this.ERRORS_ID : undefined}
                    initialValue={this.props.initialName}
                    onValueChange={this.onBranchNameChange}
                  />

                  {renderBranchNameRuleError(
                    this.state.currentError,
                    this.ERRORS_ID,
                    this.state.branchName
                  )}

                  {renderBranchNameExistsOnRemoteWarning(
                    this.state.branchName,
                    this.props.allBranches
                  )}

                  {this.renderBranchSelection()}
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
                    >
                      {this.props.okButtonText ?? '创建分支'}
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

  private onBranchNameChange = (name: string) => {
    this.updateBranchName(name)
  }

  private async updateBranchName(branchName: string) {
    this.setState({ branchName })

    const alreadyExists =
      this.props.allBranches.findIndex(b => b.name === branchName) > -1

    const currentError = alreadyExists
      ? {
          error: new Error(`分支「${branchName}」已存在。`),
          isWarning: false,
        }
      : null

    if (!currentError) {
      if (this.branchRulesDebounceId !== null) {
        window.clearTimeout(this.branchRulesDebounceId)
      }

      this.branchRulesDebounceId = window.setTimeout(
        this.checkBranchRules,
        500,
        branchName
      )
    }

    this.setState({
      branchName,
      currentError,
    })
  }

  private checkBranchRules = async (branchName: string) => {
    if (
      this.state.branchName !== branchName ||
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
    if (this.state.branchName !== branchName) {
      return
    }

    if (result !== null) {
      this.setState({ currentError: result })
    }
  }

  private createBranch = async () => {
    const name = this.state.branchName

    let startPoint: string | null = null
    let noTrack = false

    const { defaultBranch, upstreamDefaultBranch, repository } = this.props

    if (this.props.targetCommit !== undefined) {
      startPoint = this.props.targetCommit.sha
    } else if (this.state.startPoint === StartPoint.DefaultBranch) {
      // This really shouldn't happen, we take all kinds of precautions
      // to make sure the startPoint state is valid given the current props.
      if (!defaultBranch) {
        this.setState({
          currentError: {
            error: new Error('无法确定默认分支。'),
            isWarning: false,
          },
        })
        return
      }

      startPoint = defaultBranch.name
    } else if (this.state.startPoint === StartPoint.UpstreamDefaultBranch) {
      // This really shouldn't happen, we take all kinds of precautions
      // to make sure the startPoint state is valid given the current props.
      if (!upstreamDefaultBranch) {
        this.setState({
          currentError: {
            error: new Error('无法确定上游仓库的默认分支。'),
            isWarning: false,
          },
        })
        return
      }

      startPoint = upstreamDefaultBranch.name
      noTrack = true
    }

    if (name.length > 0) {
      this.setState({
        isCreatingBranch: true,
        tipAtCreateStart: this.props.tip,
        defaultBranchAtCreateStart: defaultBranch,
      })

      // If createBranch is provided, use it instead of dispatcher
      if (this.props.createBranch !== undefined) {
        this.props.createBranch(name, startPoint, noTrack)
        return
      }

      const timer = startTimer('create branch', repository)
      const branch = await this.props.dispatcher.createBranch(
        repository,
        name,
        startPoint,
        noTrack
      )
      timer.done()
      this.props.onDismissed()

      // If the operation was successful and the branch was created from a
      // commit, invoke the callback.
      if (
        branch !== undefined &&
        this.props.targetCommit !== undefined &&
        this.props.onBranchCreatedFromCommit !== undefined
      ) {
        this.props.onBranchCreatedFromCommit()
      }
    }
  }

  /**
   * Render options for a non-fork repository
   *
   * Gives user the option to make a new branch from
   * the default branch.
   */
  private renderRegularBranchSelection(
    currentBranchName: string,
    defaultBranch: Branch | null
  ) {
    if (defaultBranch === null || defaultBranch.name === currentBranchName) {
      return (
        <div className="create-branch-base-summary">
          新分支将基于当前分支 <Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>{currentBranchName}</Chip> 创建。
          {defaultBranch?.name === currentBranchName && (
            <>当前分支也是此仓库的{defaultBranchLink}。</>
          )}
          {this.renderForkLink()}
        </div>
      )
    } else {
      const items = [
        {
          title: defaultBranch.name,
          key: StartPoint.DefaultBranch,
        },
        {
          title: currentBranchName,
          key: StartPoint.CurrentBranch,
        },
      ]

      const selectedValue =
        this.state.startPoint === StartPoint.DefaultBranch
          ? this.state.startPoint
          : StartPoint.CurrentBranch

      return (
        <div className="create-branch-base-selection">
          {this.renderOptions(items, selectedValue)}
          {this.renderForkLink()}
        </div>
      )
    }
  }

  /**
   * Render options if we're in a fork
   *
   * Gives user the option to make a new branch from
   * the upstream default branch.
   */
  private renderForkBranchSelection(
    currentBranchName: string,
    upstreamDefaultBranch: Branch
  ) {
    // Even with the same short name, local and upstream branches can diverge.
    const items = [
      {
        title: upstreamDefaultBranch.name,
        key: StartPoint.UpstreamDefaultBranch,
      },
      {
        title: currentBranchName,
        key: StartPoint.CurrentBranch,
      },
    ]

    const selectedValue =
      this.state.startPoint === StartPoint.UpstreamDefaultBranch
        ? this.state.startPoint
        : StartPoint.CurrentBranch
    return (
      <div className="create-branch-fork-base-selection">
        {this.renderOptions(items, selectedValue)}
        {this.renderForkLink()}
      </div>
    )
  }

  private renderForkLink = () => {
    if (isRepositoryWithForkedGitHubRepository(this.props.repository)) {
      return (
        <div className="secondary-text create-branch-fork-settings-hint">
          默认分支的来源取决于
          <Button
            variant="ghost"
            className="link-button-component"
            onClick={this.onForkSettingsClick}
          >
            <ForkLabel />
            用途
          </Button>
          设置。
        </div>
      )
    } else {
      return
    }
  }

  /** Shared method for rendering two choices in this component */
  private renderOptions = (
    items: ReadonlyArray<{
      key: StartPoint
      title: string
      description?: React.ReactNode
    }>,
    selectedValue: StartPoint
  ) => (
    <div className="row-component create-branch-start-point-options">
      <Fieldset className="vertical-segmented-control">
        <Fieldset.Legend id="vertical-segment-control-label">
          选择新分支的起点
        </Fieldset.Legend>
        <RadioGroup
          className="vertical-segmented-control"
          value={String(selectedValue)}
          onChange={value => {
            const selected = items.find(option => String(option.key) === value)
            if (selected !== undefined) {
              this.onBaseBranchChanged(selected.key)
            }
          }}
        >
          {items.map(item => (
            <Radio
              className="radio-button-component"
              key={item.key}
              value={String(item.key)}
              inputRef={input => {
                if (input) input.tabIndex = item.key === selectedValue ? 0 : -1
              }}
            >
              <Radio.Content
                onDoubleClick={event =>
                  event.currentTarget.closest('form')?.requestSubmit()
                }
              >
                <Radio.Control>
                  <Radio.Indicator />
                </Radio.Control>
                <Label>
                  <div className="title create-branch-start-point-label">{item.title}</div>
                  {'description' in item && item.description && (
                    <p>{item.description}</p>
                  )}
                </Label>
              </Radio.Content>
            </Radio>
          ))}
        </RadioGroup>
      </Fieldset>
    </div>
  )

  private onForkSettingsClick = () => {
    this.props.dispatcher.showPopup({
      type: PopupType.RepositorySettings,
      repository: this.props.repository,
      initialSelectedTab: RepositorySettingsTab.ForkSettings,
    })
  }
}

/** Reusable snippet */
const defaultBranchLink = (
  <Link
    href="https://help.github.com/articles/setting-the-default-branch/"
    className="link-button-component"
    onClick={openExternalLink}
  >
    默认分支
  </Link>
)

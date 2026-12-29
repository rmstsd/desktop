import { Chip } from '../lib/antd-ui/chip'
import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { x as closeIcon } from '../octicons/octicons.generated'
import { Spinner } from '../lib/antd-ui/spinner'
import { Description } from '../lib/antd-ui/description'
import { AriaLiveContainer } from '../accessibility/aria-live-container'
import { alert as warningIcon } from '../octicons/octicons.generated'

import { showEditMenu } from '../lib/edit-menu'
import { TextField } from '../lib/antd-ui/textfield'
import { Input } from '../lib/antd-ui/input'
import { Link } from '../lib/antd-ui/link'
import { openExternalLink } from '../lib/open-external-link'
import { Checkbox } from '../lib/antd-ui/checkbox'
import { Label } from '../lib/antd-ui/label'
import { Alert } from '../lib/antd-ui/alert'
import { stop as stopIcon } from '../octicons/octicons.generated'
import { Octicon } from '../octicons'
import { Modal } from '../lib/antd-ui/modal'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button } from '../lib/antd-ui/button'
import { controlAttributes } from '../lib/aria-types'
import * as React from 'react'
import * as Path from 'path'

import { Dispatcher } from '../dispatcher'
import {
  initGitRepository,
  createCommit,
  getStatus,
  getRepositoryType,
  RepositoryType,
} from '../../lib/git'

import { writeDefaultReadme } from './write-default-readme'
import { writeGitDescription } from '../../lib/git/description'
import { writeGitAttributes } from './git-attributes'

import { PopupType } from '../../models/popup'

import { enableReadmeOverwriteWarning } from '../../lib/feature-flag'

import { mkdir } from 'fs/promises'
import { directoryExists } from '../../lib/directory-exists'
import { join } from 'path'
import { isTopMostDialog } from '../dialog/is-top-most'

import { CreateRepositoryError } from '../../lib/error-with-metadata'
import { RepositoryPath } from '../lib/repository-path'
import { pathExists } from '../../lib/path-exists'
import {
  canonicalMutationPath,
  isRepositoryAffectedByAssistedCommit,
  withoutRepositoryGitAccess,
} from '../../lib/git/repository-operation'
import { Repository } from '../../models/repository'
import { Account, isSameAccount } from '../../models/account'
import { AccountPicker } from '../account-picker'

/** URL used to provide information about submodules to the user. */
const submoduleDocsUrl = 'https://gh.io/git-submodules'

interface ICreateRepositoryProps {
  readonly dispatcher: Dispatcher
  readonly onDismissed: () => void

  /** Prefills path input so user doesn't have to. */
  readonly initialPath?: string

  /** Whether the dialog is the top most in the dialog stack */
  readonly isTopMost: boolean

  /** The signed-in accounts the repository can be assigned to. */
  readonly accounts: ReadonlyArray<Account>
}

interface ICreateRepositoryState {
  /** The resolved full path (path + sanitized name), or null if incomplete. */
  readonly fullPath: string | null

  /** The raw name entered by the user. Used for the README. */
  readonly name: string

  /** The base directory path. Needed for persisting default directory. */
  readonly path: string | null

  readonly description: string

  /** Is the given path able to be written to? */
  readonly isValidPath: boolean | null

  /** Is the given path already a repository? */
  readonly isRepository: boolean

  /** Is the given path already a subfolder of a repository? */
  readonly isSubFolderOfRepository: boolean

  /** Should the repository be created with a default README? */
  readonly createWithReadme: boolean

  /** Is the repository currently in the process of being created? */
  readonly creating: boolean

  /**
   * Whether or not a README.md file already exists in the
   * directory that may be overwritten by initializing with
   * a new README.md.
   */
  readonly readMeExists: boolean

  /** The account to assign to the repository, or null for no account. */
  readonly account: Account | null
}

/** The Create New Repository component. */
export class CreateRepository extends React.Component<
  ICreateRepositoryProps,
  ICreateRepositoryState
> {
  private mounted = false
  private canonicalCreationPath:
    | { readonly path: string; readonly canonical: string }
    | undefined

  private checkIsTopMostDialog = isTopMostDialog(
    () => {
      if (this.state.fullPath !== null) {
        this.updateReadMeExists(this.state.fullPath)
      }
      window.addEventListener('focus', this.onWindowFocus)
    },
    () => {
      window.removeEventListener('focus', this.onWindowFocus)
    }
  )

  public constructor(props: ICreateRepositoryProps) {
    super(props)

    this.state = {
      fullPath: null,
      path: null,
      name: '',
      description: '',
      createWithReadme: false,
      creating: false,
      isValidPath: null,
      isRepository: false,
      readMeExists: false,
      isSubFolderOfRepository: false,
      account: null,
    }
  }

  public componentDidMount() {
    this.mounted = true
    this.checkIsTopMostDialog(this.props.isTopMost)
  }

  public componentDidUpdate(): void {
    this.checkIsTopMostDialog(this.props.isTopMost)
  }

  public componentWillUnmount(): void {
    this.mounted = false
    this.checkIsTopMostDialog(false)
  }

  private onFullPathChanged = (fullPath: string | null) => {
    this.setState({
      fullPath,
      isRepository: false,
      isSubFolderOfRepository: false,
    })

    if (fullPath !== null) {
      this.updateIsRepository(fullPath)
      this.updateReadMeExists(fullPath)
    }
  }

  private onPathChanged = (path: string) => {
    this.setState({ path })
  }

  private onNameChanged = (name: string) => {
    this.setState({ name })
  }

  private async updateIsRepository(fullPath: string) {
    const canonical = await canonicalMutationPath(fullPath).catch(error => {
      log.error('Unable to resolve repository creation destination', error)
      return undefined
    })
    if (canonical !== undefined && this.state.fullPath === fullPath) {
      this.canonicalCreationPath = { path: fullPath, canonical }
      if (this.mounted) {
        this.forceUpdate()
      }
    }
    const type = await getRepositoryType(fullPath).catch(e => {
      log.error(`Unable to determine repository type`, e)
      return { kind: 'missing' } as RepositoryType
    })

    let isRepository: boolean = type.kind !== 'missing'
    let isSubFolderOfRepository = false
    if (type.kind === 'unsafe') {
      // If the path is considered unsafe by Git we won't be able to
      // verify that it's a repository (or worktree). So we'll fall back to this
      // naive approximation.
      isRepository = await directoryExists(join(fullPath, '.git'))
    }

    if (type.kind === 'regular') {
      // If the path is a regular repository, we'll check if the top level. If it
      // isn't than, the path is a subfolder of the repository and a user may want
      // to make it into a repository.
      isRepository = type.topLevelWorkingDirectory === fullPath
      isSubFolderOfRepository = !isRepository
    }

    if (!this.mounted) {
      return
    }
    // Only update if the full path is still what we were checking.
    this.setState(state =>
      state.fullPath === fullPath
        ? { isRepository, isSubFolderOfRepository }
        : null
    )
  }

  private onDescriptionChanged = (description: string) => {
    this.setState({ description })
  }

  private async updateReadMeExists(fullPath: string) {
    if (!enableReadmeOverwriteWarning()) {
      return
    }

    const readMePath = Path.join(fullPath, 'README.md')
    const readMeExists = await pathExists(readMePath)

    if (!this.mounted) {
      return
    }
    // Only update if the full path is still current.
    this.setState(state =>
      state.fullPath === fullPath ? { readMeExists } : null
    )
  }

  private resolveRepositoryRoot(): string | null {
    return this.state.fullPath
  }

  private createRepository = async () => {
    const fullPath = this.resolveRepositoryRoot()

    if (fullPath === null) {
      // Shouldn't be able to get here with a null full path, but if you did,
      // display error.
      this.setState({ isValidPath: true })
      return
    }

    if (this.state.creating) {
      return
    }
    const initialState = Object.freeze({
      name: this.state.name,
      path: this.state.path,
      description: this.state.description,
      createWithReadme: this.state.createWithReadme,
      account: this.getSelectedAccount(),
    })
    this.setState({ creating: true })
    try {
      const repository = await this.props.dispatcher.createRepository(
        fullPath,
        () => this.createRepositoryCore(fullPath, initialState)
      )
      if (repository !== undefined) {
        this.updateDefaultDirectory(initialState.path)
        await this.props.dispatcher.selectRepository(repository)
        this.props.dispatcher.recordCreateRepository()
        if (this.mounted) {
          this.props.onDismissed()
        }
      }
    } catch (error) {
      log.error(`createRepository: creation failed at ${fullPath}`, error)
      this.postCreationError(error)
    } finally {
      if (this.mounted) {
        this.setState({ creating: false })
      }
    }
  }

  private async createRepositoryCore(
    fullPath: string,
    options: Pick<
      ICreateRepositoryState,
      'name' | 'description' | 'createWithReadme' | 'account'
    >
  ): Promise<Repository | undefined> {
    try {
      await mkdir(fullPath, { recursive: true })
      if (this.mounted) {
        this.setState({ isValidPath: true })
      }
    } catch (e) {
      if (e.code === 'EACCES' && e.errno === -13) {
        if (this.mounted) {
          this.setState({ isValidPath: false })
        }
        return
      }

      log.error(
        `createRepository: the directory at ${fullPath} is not valid`,
        e
      )
      this.postCreationError(e)
      return
    }

    try {
      await initGitRepository(fullPath)
    } catch (e) {
      log.error(
        `createRepository: unable to initialize a Git repository at ${fullPath}`,
        e
      )
      this.postCreationError(e)
      return
    }

    const repositories = await this.props.dispatcher.addRepositories([fullPath])
    if (repositories.length < 1) {
      return
    }

    // Assign the account before writing any files so that the initial commit
    // uses its commit identity.
    const repository =
      options.account === null
        ? repositories[0]
        : await this.assignAccount(repositories[0], options.account)

    if (options.createWithReadme) {
      try {
        await writeDefaultReadme(fullPath, options.name, options.description)
      } catch (e) {
        log.error(`createRepository: unable to write README at ${fullPath}`, e)
        this.postCreationError(e)
      }
    }

    const description = options.description
    if (description) {
      try {
        await writeGitDescription(fullPath, description)
      } catch (e) {
        log.error(
          `createRepository: unable to write .git/description file at ${fullPath}`,
          e
        )
        this.postCreationError(e)
      }
    }

    try {
      const gitAttributes = Path.join(fullPath, '.gitattributes')
      const gitAttributesExists = await pathExists(gitAttributes)
      if (!gitAttributesExists) {
        await writeGitAttributes(fullPath)
      }
    } catch (e) {
      log.error(
        `createRepository: unable to write .gitattributes at ${fullPath}`,
        e
      )
      this.postCreationError(e)
    }

    const status = await getStatus(repository, true, true).catch(e => {
      log.error(`createRepository: unable to get status for ${fullPath}`, e)
      this.postCreationError(new CreateRepositoryError(e))
      return null
    })

    if (status === null) {
      return
    }

    try {
      const wd = status.workingDirectory
      const files = wd.files
      if (files.length > 0) {
        await createCommit(repository, 'Initial commit', files)
      }
    } catch (e) {
      log.error(`createRepository: initial commit failed at ${fullPath}`, e)
      this.postCreationError(e)
    }

    return repository
  }

  /**
   * Assign the account to the new repository, returning the updated
   * repository. Creation continues without an account if the assignment
   * fails.
   */
  private async assignAccount(
    repository: Repository,
    account: Account
  ): Promise<Repository> {
    try {
      return await this.props.dispatcher.updateRepositoryAccount(
        repository,
        account.login,
        account.endpoint
      )
    } catch (e) {
      log.error(
        `createRepository: unable to assign @${account.login} to ${repository.path}`,
        e
      )
      this.postCreationError(e)
      return repository
    }
  }

  private postCreationError(error: Error): void {
    withoutRepositoryGitAccess(() => this.props.dispatcher.postError(error))
  }

  private updateDefaultDirectory = (path: string | null) => {
    // don't update the default directory as a result of creating the
    // repository from an empty folder, because this value will be the
    // repository path itself
    if (!this.props.initialPath && path !== null) {
      RepositoryPath.setDefaultPath(path)
    }
  }

  private onCreateWithReadmeChange = (checked: boolean) => {
    this.setState({
      createWithReadme: checked,
    })
  }

  /** The selected account, if it's still signed in. */
  private getSelectedAccount(): Account | null {
    const { account } = this.state
    return account !== null &&
      this.props.accounts.some(a => isSameAccount(a, account))
      ? account
      : null
  }

  private onSelectedAccountChanged = (account: Account) => {
    this.setState({ account })
  }

  private onNoAccountSelected = () => {
    this.setState({ account: null })
  }

  private renderAccountPicker() {
    if (this.props.accounts.length === 0) {
      return null
    }

    return (
      <div className="row-component create-repository-account-picker">
        <AccountPicker
          accounts={this.props.accounts}
          selectedAccount={this.getSelectedAccount()}
          onSelectedAccountChanged={this.onSelectedAccountChanged}
          onNoAccountSelected={this.onNoAccountSelected}
          groupByHost
        />
      </div>
    )
  }

  private renderInvalidPathError() {
    const isValidPath = this.state.isValidPath
    const pathSet = isValidPath !== null

    if (!pathSet || isValidPath) {
      return null
    }

    return (
      <Alert
        status="danger"
        className="dialog-banner dialog-error"
        role="alert"
      >
        <Octicon symbol={stopIcon} />
        <Alert.Content>
          无法在此路径创建目录。请检查你是否有权限在此处创建目录。
        </Alert.Content>
      </Alert>
    )
  }

  private renderGitRepositoryError() {
    const { isRepository, fullPath } = this.state

    if (!fullPath || !isRepository) {
      return null
    }

    return (
      <div className="row-component create-repository-existing-path-error">
        <>
          {' '}
          <Description
            id="existing-repository-path-error"
            className="input-description input-description-error"
          >
            <Octicon symbol={stopIcon} />
            <span className="input-description-content">
              目录 <Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>{fullPath}</Chip> 似乎已是 Git 仓库。要改为
              <Button
                variant="ghost"
                className="link-button-component"
                onClick={this.onAddRepositoryClicked}
              >
                添加此仓库
              </Button>
              吗？
            </span>
          </Description>
          <AriaLiveContainer
            message={`目录 ${fullPath} 似乎已是 Git 仓库。要改为添加此仓库吗？`}
            trackedUserInput={fullPath}
          />
        </>
      </div>
    )
  }

  private renderGitRepositorySubFolderMessage() {
    const { isSubFolderOfRepository, fullPath } = this.state

    if (!fullPath || !isSubFolderOfRepository) {
      return null
    }

    return (
      <div className="row-component create-repository-nested-path-warning">
        <>
          {' '}
          <Description
            id="path-is-subfolder-of-repository"
            className="input-description input-description-warning"
          >
            <Octicon symbol={warningIcon} />
            <span className="input-description-content">
              目录 <Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>{fullPath}</Chip> 似乎位于另一个 Git 仓库中。
              <Link
                href={submoduleDocsUrl}
                className="link-button-component"
                onClick={openExternalLink}
              >
                了解 Git 子模块
              </Link>
            </span>
          </Description>
          <AriaLiveContainer
            message={`目录 ${fullPath} 似乎位于另一个 Git 仓库中。了解 Git 子模块。`}
            trackedUserInput={fullPath}
          />
        </>
      </div>
    )
  }

  private renderReadmeOverwriteWarning() {
    if (!enableReadmeOverwriteWarning()) {
      return null
    }

    if (
      this.state.createWithReadme === false ||
      this.state.readMeExists === false
    ) {
      return null
    }

    return (
      <div className="row-component create-repository-readme-warning">
        <>
          {' '}
          <Description
            id="readme-overwrite-warning"
            className="input-description input-description-warning"
          >
            <Octicon symbol={warningIcon} />
            <span className="input-description-content">
              此目录中已有 <Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>README.md</Chip> 文件。勾选此项将覆盖现有文件。
            </span>
          </Description>
          <AriaLiveContainer
            message="此目录中已有 README.md 文件。勾选此项将覆盖现有文件。"
            trackedUserInput={this.state.createWithReadme}
          />
        </>
      </div>
    )
  }

  private renderPathMessage = () => {
    const { fullPath, isRepository } = this.state

    if (fullPath === null || isRepository) {
      return null
    }

    return (
      <div className="create-repository-path-preview" id="create-repo-path-msg">
        仓库将创建在 <Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>{fullPath}</Chip>。
      </div>
    )
  }

  private onAddRepositoryClicked = () => {
    this.props.onDismissed()

    const { fullPath } = this.state

    if (fullPath !== null) {
      this.props.dispatcher.showPopup({
        type: PopupType.AddRepository,
        path: fullPath,
      })
    }
  }

  public render() {
    const fullPath = this.state.fullPath
    const protectedDestination =
      fullPath !== null &&
      isRepositoryAffectedByAssistedCommit(
        this.canonicalCreationPath?.path === fullPath
          ? this.canonicalCreationPath.canonical
          : fullPath
      )
    const disabled =
      this.state.fullPath === null ||
      this.state.creating ||
      this.state.isRepository ||
      protectedDestination

    return (
      <ModalHost
        className="create-repository-dialog"
        id="create-repository"
        onDismissed={this.props.onDismissed}
        onSubmit={this.createRepository}
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                新建仓库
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
                {this.renderInvalidPathError()}
                {protectedDestination && (
                  <Alert
                    status="danger"
                    className="dialog-banner dialog-error"
                    role="alert"
                  >
                    <Octicon symbol={stopIcon} />
                    <Alert.Content>
                      请先完成或取消辅助提交，再在此目录中新建仓库。
                    </Alert.Content>
                  </Alert>
                )}

                <Modal.Body className="dialog-content">
                  <RepositoryPath
                    initialName={
                      this.props.initialPath
                        ? Path.basename(this.props.initialPath)
                        : undefined
                    }
                    initialPath={
                      this.props.initialPath
                        ? Path.dirname(this.props.initialPath)
                        : undefined
                    }
                    onFullPathChanged={this.onFullPathChanged}
                    onNameChanged={this.onNameChanged}
                    onPathChanged={this.onPathChanged}
                    namePlaceholder="仓库名称"
                    pathPlaceholder="仓库路径"
                    nameAriaDescribedBy="existing-repository-path-error repo-sanitized-name-warning"
                    pathAriaDescribedBy="existing-repository-path-error path-is-subfolder-of-repository"
                  />

                  <div className="row-component create-repository-description">
                    <TextField
                      className="text-box-component"
                      onChange={this.onDescriptionChanged}
                      value={this.state.description}
                    >
                      <Label>描述</Label>
                      <Input spellCheck={false} onContextMenu={showEditMenu} />
                    </TextField>
                  </div>

                  {this.renderAccountPicker()}

                  {this.renderGitRepositoryError()}
                  {this.renderGitRepositorySubFolderMessage()}

                  <div className="row-component create-repository-readme-option">
                    <Checkbox
                      className="checkbox-component"
                      isSelected={this.state.createWithReadme}
                      onChange={this.onCreateWithReadmeChange}
                      onDoubleClick={event => event.stopPropagation()}
                      {...controlAttributes({
                        describedby: 'readme-overwrite-warning',
                      })}
                    >
                      <Checkbox.Content>
                        <Checkbox.Control>
                          <Checkbox.Indicator />
                        </Checkbox.Control>
                        <Label>使用 README 文件初始化仓库</Label>
                      </Checkbox.Content>
                    </Checkbox>
                  </div>
                  {this.renderReadmeOverwriteWarning()}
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
                      {...controlAttributes({
                        describedby: 'create-repo-path-msg',
                      })}
                    >
                      创建仓库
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

  private onWindowFocus = () => {
    // Verify whether or not a README.md file exists at the chosen directory
    // in case one has been added or removed and the warning can be displayed.
    if (this.state.fullPath !== null) {
      this.updateReadMeExists(this.state.fullPath)
    }
  }
}

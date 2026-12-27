import { Chip } from '../lib/antd-ui/chip'
import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { x as closeIcon } from '../octicons/octicons.generated'
import { Spinner } from '../lib/antd-ui/spinner'
import { Description } from '../lib/antd-ui/description'
import { Octicon } from '../octicons'
import { stop as errorIcon } from '../octicons/octicons.generated'

import { Label } from '../lib/antd-ui/label'
import { showEditMenu } from '../lib/edit-menu'
import { TextField } from '../lib/antd-ui/textfield'
import { Input } from '../lib/antd-ui/input'
import { controlAttributes } from '../lib/aria-types'
import { Modal } from '../lib/antd-ui/modal'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button as HeroButton } from '../lib/antd-ui/button'
import * as React from 'react'
import * as Path from 'path'
import { Dispatcher } from '../dispatcher'
import { addSafeDirectory, getRepositoryType } from '../../lib/git'

import { PopupType } from '../../models/popup'

import { FoldoutType } from '../../lib/app-state'

import untildify from 'untildify'
import { showOpenDialog } from '../main-process-proxy'


import { IAccessibleMessage } from '../../models/accessible-message'

interface IAddExistingRepositoryProps {
  readonly dispatcher: Dispatcher
  readonly onDismissed: () => void

  /** An optional path to prefill the path text box with.
   * Defaults to the empty string if not defined.
   */
  readonly path?: string
}

interface IAddExistingRepositoryState {
  readonly path: string

  /**
   * Indicates whether or not to render a warning message about the entered path
   * not containing a valid Git repository. This value differs from `isGitRepository` in that it holds
   * its value when the path changes until we've gotten a definitive answer from the asynchronous
   * method that the path is, or isn't, a valid repository path. Separating the two means that
   * we don't toggle visibility of the warning message until it's really necessary, preventing
   * flickering for our users as they type in a path.
   */
  readonly showNonGitRepositoryWarning: boolean
  readonly isRepositoryBare: boolean
  readonly isRepositoryUnsafe: boolean
  readonly repositoryUnsafePath?: string
  readonly isTrustingRepository: boolean
}

/** The component for adding an existing local repository. */
export class AddExistingRepository extends React.Component<
  IAddExistingRepositoryProps,
  IAddExistingRepositoryState
> {
  private pathTextBoxRef = React.createRef<HTMLInputElement>()

  public constructor(props: IAddExistingRepositoryProps) {
    super(props)

    const path = this.props.path ? this.props.path : ''

    this.state = {
      path,
      showNonGitRepositoryWarning: false,
      isRepositoryBare: false,
      isRepositoryUnsafe: false,
      isTrustingRepository: false,
    }
  }

  private onTrustDirectory = async () => {
    this.setState({ isTrustingRepository: true })
    const { repositoryUnsafePath, path } = this.state
    try {
      if (repositoryUnsafePath) {
        await addSafeDirectory(repositoryUnsafePath)
      }
      await this.validatePath(path)
    } catch (error) {
      this.props.dispatcher.postError(error)
    } finally {
      this.setState({ isTrustingRepository: false })
    }
  }

  private async updatePath(path: string) {
    this.setState({ path })
  }

  private async validatePath(path: string): Promise<boolean> {
    const repositoryPath = this.unquotePath(path)

    if (repositoryPath.length === 0) {
      this.setState({
        isRepositoryBare: false,
        showNonGitRepositoryWarning: false,
      })
      return false
    }

    const type = await getRepositoryType(repositoryPath)

    const isRepository = type.kind !== 'missing' && type.kind !== 'unsafe'
    const isRepositoryUnsafe = type.kind === 'unsafe'
    const isRepositoryBare = type.kind === 'bare'
    const showNonGitRepositoryWarning = !isRepository || isRepositoryBare
    const repositoryUnsafePath = type.kind === 'unsafe' ? type.path : undefined

    this.setState(state =>
      path === state.path
        ? {
            isRepositoryBare,
            isRepositoryUnsafe,
            showNonGitRepositoryWarning,
            repositoryUnsafePath,
          }
        : null
    )

    return path.length > 0 && isRepository && !isRepositoryBare
  }

  private buildBareRepositoryError() {
    if (
      !this.state.path.length ||
      !this.state.showNonGitRepositoryWarning ||
      !this.state.isRepositoryBare
    ) {
      return null
    }

    const msg = '此目录似乎是一个裸仓库。GitHub Desktop 暂不支持裸仓库。'

    return { screenReaderMessage: msg, displayedMessage: msg }
  }

  private buildRepositoryUnsafeError() {
    const { repositoryUnsafePath, path } = this.state
    if (
      !this.state.path.length ||
      !this.state.showNonGitRepositoryWarning ||
      !this.state.isRepositoryUnsafe ||
      repositoryUnsafePath === undefined
    ) {
      return null
    }

    // Git for Windows will replace backslashes with slashes in the error
    // message so we'll do the same to not show "the repo at path c:/repo"
    // when the entered path is `c:\repo`.
    const convertedPath = __WIN32__ ? path.replaceAll('\\', '/') : path

    const displayedMessage = (
      <>
        <p>
          此 Git 仓库
          {repositoryUnsafePath !== convertedPath && (
            <>
              （<Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>{repositoryUnsafePath}</Chip>）
            </>
          )}
          似乎属于这台计算机上的其他用户。添加不受信任的仓库可能会自动执行其中的文件。
        </p>
        <p>
          如果你信任该目录的所有者，可以
          <HeroButton
            variant="ghost"
            className="link-button-component"
            onClick={this.onTrustDirectory}
          >
            将此目录添加到例外列表
          </HeroButton>
          后继续。
        </p>
      </>
    )

    const screenReaderMessage = `Git 仓库 ${repositoryUnsafePath} 似乎属于这台计算机上的其他用户。添加不受信任的仓库可能会自动执行其中的文件。如果你信任该目录的所有者，可以将此目录添加到例外列表后继续。`

    return { screenReaderMessage, displayedMessage }
  }

  private buildNotAGitRepositoryError(): IAccessibleMessage | null {
    if (!this.state.path.length || !this.state.showNonGitRepositoryWarning) {
      return null
    }

    const displayedMessage = (
      <>
        <p>此目录似乎不是 Git 仓库。</p>
        <p>
          要在此处
          <HeroButton
            variant="ghost"
            className="link-button-component"
            onClick={this.onCreateRepositoryClicked}
          >
            新建仓库
          </HeroButton>
          吗？
        </p>
      </>
    )

    const screenReaderMessage = '此目录似乎不是 Git 仓库。要在此处新建仓库吗？'

    return { screenReaderMessage, displayedMessage }
  }

  private renderErrors() {
    const msg: IAccessibleMessage | null =
      this.buildBareRepositoryError() ??
      this.buildRepositoryUnsafeError() ??
      this.buildNotAGitRepositoryError()

    if (msg === null) {
      return null
    }

    return (
      <div className="row-component">
        <Description
          id="add-existing-repository-path-error"
          className="input-description input-description-error"
          role="alert"
        >
          <Octicon symbol={errorIcon} />
          <span className="input-description-content">
            {msg.displayedMessage}
          </span>
        </Description>
      </div>
    )
  }

  public render() {
    return (
      <ModalHost
        id="add-existing-repository"
        onDismissed={this.props.onDismissed}
        onSubmit={this.addRepository}
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                添加本地仓库
              </Modal.Heading>
              {this.state.isTrustingRepository && (
                <Spinner className="icon" size="sm" />
              )}
              <HeroButton
                variant="ghost"
                size="sm"
                className="close"
                onPress={dismiss}
              >
                <span className="sr-only">关闭</span>
                <Octicon symbol={closeIcon} />
              </HeroButton>
            </Modal.Header>
            <Form onSubmit={submit} onReset={dismiss}>
              <Fieldset>
                <Modal.Body className="dialog-content">
                  <div className="row-component">
                    <TextField
                      className="text-box-component"
                      onChange={this.onPathChanged}
                      value={this.state.path}
                      {...controlAttributes({
                        describedby: 'add-existing-repository-path-error',
                      })}
                    >
                      <Label>本地路径</Label>
                      <Input
                        ref={this.pathTextBoxRef}
                        placeholder="仓库路径"
                        spellCheck={false}
                        onContextMenu={showEditMenu}
                      />
                    </TextField>
                    <HeroButton
                      variant="secondary"
                      className="button-component"
                      onClick={this.showFilePicker}
                    >
                      选择
                    </HeroButton>
                  </div>
                  {this.renderErrors()}
                </Modal.Body>

                <Modal.Footer className="dialog-footer">
                  <ButtonGroup className="button-group">
                    <HeroButton
                      variant="secondary"
                      className="button-component"
                      type="reset"
                    >
                      取消
                    </HeroButton>
                    <HeroButton
                      variant="primary"
                      className="button-component"
                      type="submit"
                    >
                      添加仓库
                    </HeroButton>
                  </ButtonGroup>
                </Modal.Footer>
              </Fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private onPathChanged = async (path: string) => {
    if (this.state.path !== path) {
      this.updatePath(path)
    }
  }

  private showFilePicker = async () => {
    const path = await showOpenDialog({
      properties: ['createDirectory', 'openDirectory'],
    })

    if (path === null) {
      return
    }

    this.updatePath(path)
  }

  private resolvedPath(path: string): string {
    return Path.resolve('/', untildify(this.unquotePath(path)))
  }

  private unquotePath(path: string): string {
    return path.startsWith('"') && path.endsWith('"') ? path.slice(1, -1) : path
  }

  private addRepository = async () => {
    const { path } = this.state
    const isValidPath = await this.validatePath(path)

    if (!isValidPath) {
      this.pathTextBoxRef.current?.focus()
      return
    }

    this.props.onDismissed()
    const { dispatcher } = this.props

    const resolvedPath = this.resolvedPath(path)
    const repositories = await dispatcher.addRepositories([resolvedPath])

    if (repositories.length > 0) {
      dispatcher.closeFoldout(FoldoutType.Repository)
      dispatcher.selectRepository(repositories[0])
      dispatcher.recordAddExistingRepository()
    }
  }

  private onCreateRepositoryClicked = () => {
    this.props.onDismissed()

    const resolvedPath = this.resolvedPath(this.state.path)

    return this.props.dispatcher.showPopup({
      type: PopupType.CreateRepository,
      path: resolvedPath,
    })
  }
}

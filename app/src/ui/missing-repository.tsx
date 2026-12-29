import { Chip } from './lib/antd-ui/chip'
import { Button } from './lib/antd-ui/button'
import { Spinner } from './lib/antd-ui/spinner'
import * as React from 'react'

import { UiView } from './ui-view'
import { Dispatcher } from './dispatcher'
import { Repository } from '../models/repository'

import { addSafeDirectory, getRepositoryType } from '../lib/git'


interface IMissingRepositoryProps {
  readonly dispatcher: Dispatcher
  readonly repository: Repository
}

interface IMissingRepositoryState {
  readonly isPathUnsafe: boolean
  readonly unsafePath?: string
  readonly isTrustingPath: boolean
}

/** The view displayed when a repository is missing. */
export class MissingRepository extends React.Component<
  IMissingRepositoryProps,
  IMissingRepositoryState
> {
  public constructor(props: IMissingRepositoryProps) {
    super(props)
    this.state = { isPathUnsafe: false, isTrustingPath: false }
  }

  private onTrustDirectory = async () => {
    this.setState({ isTrustingPath: true })
    const { unsafePath } = this.state
    const { repository } = this.props

    try {
      if (unsafePath) {
        await addSafeDirectory(unsafePath)
        const type = await getRepositoryType(repository.path)
        if (type.kind !== 'unsafe') {
          this.checkAgain()
        }
      }
    } catch (error) {
      this.props.dispatcher.postError(error)
    } finally {
      this.setState({ isTrustingPath: false })
    }
  }

  public async componentDidMount() {
    this.updateUnsafePathState()
  }

  public async componentDidUpdate(prevProps: IMissingRepositoryProps) {
    if (prevProps.repository.path !== this.props.repository.path) {
      this.updateUnsafePathState()
    }
  }

  private updateUnsafePathState = async () => {
    const { path } = this.props.repository
    const type = await getRepositoryType(path)
    if (path === this.props.repository.path) {
      this.setState({
        isPathUnsafe: type.kind === 'unsafe',
        unsafePath: type.kind === 'unsafe' ? type.path : undefined,
      })
    }
  }

  public render() {
    const buttons = new Array<React.JSX.Element>()
    const { isPathUnsafe, unsafePath } = this.state

    if (!isPathUnsafe) {
      buttons.push(
        <Button
          key="locate"
          variant="primary"
          className="button-component"
          type="submit"
          render={props => <button {...props} onClickCapture={this.locate} />}
        >
          重新定位…
        </Button>
      )

      if (this.canCloneAgain()) {
        buttons.push(
          <Button
            key="clone-again"
            variant="secondary"
            className="button-component"
            onClick={this.cloneAgain}
          >
            重新克隆
          </Button>
        )
      }
    } else {
      buttons.push(
        <Button
          key="trustDirectory"
          variant="primary"
          className="button-component"
          type="submit"
          isDisabled={this.state.isTrustingPath}
          render={props => (
            <button {...props} onClickCapture={this.onTrustDirectory} />
          )}
        >
          {this.state.isTrustingPath && <Spinner size="sm" color="current" />}
          信任仓库
        </Button>
      )
    }

    buttons.push(
      <Button
        key="remove"
        variant="secondary"
        className="button-component"
        onClick={this.remove}
      >
        移除
      </Button>
    )

    if (isPathUnsafe) {
      return (
        <UiView className="unsafe-repository-view" id="missing-repository-view">
          <div className="title-container unsafe-repository-notice">
            <div className="title">
              仓库“{this.props.repository.name}”可能不安全
            </div>
            <div className="details unsafe-repository-details">
              <p>
                位于 <Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>{unsafePath}</Chip> 的 Git
                仓库似乎属于这台计算机上的其他用户。添加不受信任的仓库可能会自动执行其中的文件。
              </p>
              <p>
                如果你信任该目录的所有者，可以点击“信任仓库”将此目录添加到例外列表后继续。
              </p>
            </div>
          </div>

          <div className="row-component unsafe-repository-actions">{buttons}</div>
        </UiView>
      )
    }

    return (
      <UiView className="missing-repository-view" id="missing-repository-view">
        <div className="title-container missing-repository-notice">
          <div className="title">找不到仓库“{this.props.repository.name}”</div>
          <div className="details missing-repository-details">
            上次所在位置为{' '}
            <span className="path">{this.props.repository.path}</span>。
            <Button
              variant="ghost"
              className="link-button-component"
              onClick={this.checkAgain}
            >
              重新检查
            </Button>
          </div>
        </div>

        <div className="row-component missing-repository-actions">{buttons}</div>
      </UiView>
    )
  }

  private canCloneAgain() {
    const gitHubRepository = this.props.repository.gitHubRepository
    return gitHubRepository && gitHubRepository.cloneURL
  }

  private checkAgain = () => {
    this.props.dispatcher.refreshRepository(this.props.repository)
  }

  private remove = () => {
    this.props.dispatcher.removeRepository(this.props.repository, false)
  }

  private locate = () => {
    this.props.dispatcher.relocateRepository(this.props.repository)
  }

  private cloneAgain = async () => {
    const gitHubRepository = this.props.repository.gitHubRepository
    if (!gitHubRepository) {
      return
    }

    const cloneURL = gitHubRepository.cloneURL
    if (!cloneURL) {
      return
    }

    try {
      await this.props.dispatcher.cloneAgain(
        cloneURL,
        this.props.repository.path
      )
    } catch (error) {
      this.props.dispatcher.postError(error)
    }
  }
}

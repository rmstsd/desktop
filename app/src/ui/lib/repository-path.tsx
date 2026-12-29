import { Description } from './antd-ui/description'
import { Octicon } from '../octicons'
import { alert as warningIcon } from '../octicons/octicons.generated'
import { AriaLiveContainer } from '../accessibility/aria-live-container'

import { Label } from './antd-ui/label'
import { showEditMenu } from './edit-menu'
import { TextField } from './antd-ui/textfield'
import { Input } from './antd-ui/input'
import { controlAttributes } from './aria-types'
import { Button } from './antd-ui/button'
import * as React from 'react'
import * as Path from 'path'

import { getDefaultDir, setDefaultDir } from './default-dir'
import { showOpenDialog } from '../main-process-proxy'

// We use this instead of sanitizedRepositoryName because it deals with
// valid repository names on GitHub.com but here we only care about whether
// we'll be able to create a directory with the given name. If a user
// creates a repository with a name that GitHub.com doesn't like here it'll
// get sanitized in the Publish dialog later on.
//
// Note that we don't sanitize `\` or `/` here since we use `Path.join` to
// create the full path and that will handle those characters appropriately
// letting users type something like OrgA\RepoB and have the new repo be
// created in the OrgA folder.
//
// macOS and Linux are way more allowing so there's no need to sanitize
const safeDirectoryName = (name: string) => {
  return __WIN32__ ? name.replace(/[<>:"|?*]/g, '-').replace(/\s+$/, '') : name
}

interface IRepositoryPathProps {
  /** Initial name value. Defaults to ''. */
  readonly initialName?: string

  /**
   * Initial base path value. When null or undefined the component will
   * load the user's default directory on mount.
   */
  readonly initialPath?: string | null

  /**
   * Called whenever the resolved full path changes. The full path is
   * `Path.join(path, safeDirectoryName(name))`, or `null` when the name
   * is empty or the path has not yet loaded.
   */
  readonly onFullPathChanged: (fullPath: string | null) => void

  /** Called when the name changes. */
  readonly onNameChanged?: (name: string) => void

  /** Called when the base path changes. */
  readonly onPathChanged?: (path: string) => void

  /** Optional label for the name field. Defaults to "名称". */
  readonly nameLabel?: string

  /** Optional placeholder for the name field. */
  readonly namePlaceholder?: string

  /** Optional label for the path field. Defaults to "本地路径". */
  readonly pathLabel?: string

  /** Optional placeholder for the path field. */
  readonly pathPlaceholder?: string

  /** Optional aria-describedby for the name input. */
  readonly nameAriaDescribedBy?: string

  /** Optional aria-describedby for the path input. */
  readonly pathAriaDescribedBy?: string
}

interface IRepositoryPathState {
  readonly name: string
  readonly path: string | null
}

/**
 * Reusable component for the name + path fields used when creating a
 * repository or worktree directory. Manages its own state, loads the
 * default directory when no initial path is provided, handles the
 * directory picker, and shows a warning when the name is sanitized
 * for the file system.
 *
 * The primary output is the `onFullPathChanged` callback which emits
 * the resolved full path or `null` when the inputs are incomplete.
 */
export class RepositoryPath extends React.Component<
  IRepositoryPathProps,
  IRepositoryPathState
> {
  /** Persists the given path as the default directory for future use. */
  public static setDefaultPath(path: string): void {
    setDefaultDir(path)
  }

  public constructor(props: IRepositoryPathProps) {
    super(props)
    this.state = {
      name: props.initialName ?? '',
      path: props.initialPath ?? null,
    }
  }

  public async componentDidMount() {
    if (this.state.path === null) {
      const path = await getDefaultDir()
      this.setState({ path }, () => this.notifyAll())
    } else {
      this.notifyAll()
    }
  }

  /**
   * Emit the current name, path, and full path to the parent. Called
   * once on mount (after default path loading if needed).
   */
  private notifyAll() {
    const { name, path } = this.state
    this.props.onNameChanged?.(name)
    if (path !== null) {
      this.props.onPathChanged?.(path)
    }
    this.emitFullPath()
  }

  private getFullPath(): string | null {
    const { name, path } = this.state
    if (path === null || path.length === 0 || name.trim().length === 0) {
      return null
    }
    return Path.join(path, safeDirectoryName(name))
  }

  private emitFullPath = () => {
    this.props.onFullPathChanged(this.getFullPath())
  }

  private onNameChanged = (name: string) => {
    this.setState({ name }, this.emitFullPath)
    this.props.onNameChanged?.(name)
  }

  private onPathChanged = (path: string) => {
    this.setState({ path }, this.emitFullPath)
    this.props.onPathChanged?.(path)
  }

  private showFilePicker = async () => {
    const path = await showOpenDialog({
      properties: ['createDirectory', 'openDirectory'],
    })

    if (path === null) {
      return
    }

    this.onPathChanged(path)
  }

  private renderSanitizedName() {
    const sanitizedName = safeDirectoryName(this.state.name)
    if (this.state.name === sanitizedName) {
      return null
    }

    return (
      <>
        {' '}
        <Description
          id="repo-sanitized-name-warning"
          className="input-description input-description-warning"
        >
          <Octicon symbol={warningIcon} />
          <span className="input-description-content">
            <p>文件夹将命名为“{sanitizedName}”</p>
            <span className="sr-only">无效字符已替换为连字符。</span>
          </span>
        </Description>
        <AriaLiveContainer
          message={`文件夹将命名为“${sanitizedName}”。无效字符已替换为连字符。`}
          trackedUserInput={this.state.name}
        />
      </>
    )
  }

  public render() {
    const loadingPath = this.state.path === null

    return (
      <>
        <div className="row-component repository-name-field">
          <TextField
            className="text-box-component"
            onChange={this.onNameChanged}
            value={this.state.name}
            {...controlAttributes({
              describedby: this.props.nameAriaDescribedBy,
            })}
          >
            <Label>{this.props.nameLabel ?? '名称'}</Label>
            <Input
              placeholder={this.props.namePlaceholder ?? '名称'}
              spellCheck={false}
              onContextMenu={showEditMenu}
            />
          </TextField>
        </div>

        {this.renderSanitizedName()}

        <div className="row-component repository-path-field">
          <TextField
            className="text-box-component"
            onChange={this.onPathChanged}
            isDisabled={loadingPath}
            value={this.state.path ?? ''}
            {...controlAttributes({
              describedby: this.props.pathAriaDescribedBy,
            })}
          >
            <Label>{this.props.pathLabel ?? '本地路径'}</Label>
            <Input
              placeholder={this.props.pathPlaceholder ?? '路径'}
              spellCheck={false}
              onContextMenu={showEditMenu}
            />
          </TextField>
          <Button
            variant="secondary"
            className="button-component"
            isDisabled={loadingPath}
            onClick={this.showFilePicker}
          >
            选择
          </Button>
        </div>
      </>
    )
  }
}

import { Chip } from '../lib/antd-ui/chip'
import { Label } from '../lib/antd-ui/label'
import { showEditMenu } from '../lib/edit-menu'
import { TextField } from '../lib/antd-ui/textfield'
import { Input } from '../lib/antd-ui/input'
import { Button } from '../lib/antd-ui/button'
import { Modal } from '../lib/antd-ui/modal'
import * as React from 'react'



interface ICloneGenericRepositoryProps {
  /** The URL to clone. */
  readonly url: string

  /** The path to which the repository should be cloned. */
  readonly path: string

  /** Called when the destination path changes. */
  readonly onPathChanged: (path: string) => void

  /** Called when the URL to clone changes. */
  readonly onUrlChanged: (url: string) => void

  /**
   * Called when the user should be prompted to choose a directory to clone to.
   */
  readonly onChooseDirectory: () => Promise<string | undefined>
}

/** The component for cloning a repository. */
export class CloneGenericRepository extends React.Component<
  ICloneGenericRepositoryProps,
  {}
> {
  public render() {
    return (
      <Modal.Body className="dialog-content clone-generic-repository-content">
        <div className="row-component">
          <TextField
            className="text-box-component"
            onChange={this.onUrlChanged}
            autoFocus
            value={this.props.url}
          >
            <Label>
              <div className="clone-url-textbox-label">
                <span>仓库 URL 或用户名/仓库名</span>
                <span>
                  （如 <Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>hubot/cool-repo</Chip>）
                </span>
              </div>
            </Label>
            <Input
              placeholder="仓库 URL 或用户名/仓库名"
              spellCheck={false}
              onContextMenu={showEditMenu}
            />
          </TextField>
        </div>

        <div className="row-component">
          <TextField
            className="text-box-component"
            onChange={this.props.onPathChanged}
            value={this.props.path}
          >
            <Label>本地路径</Label>
            <Input
              placeholder="仓库路径"
              spellCheck={false}
              onContextMenu={showEditMenu}
            />
          </TextField>
          <Button
            variant="secondary"
            className="button-component"
            onClick={this.props.onChooseDirectory}
          >
            选择
          </Button>
        </div>
      </Modal.Body>
    )
  }

  private onUrlChanged = (url: string) => {
    this.props.onUrlChanged(url)
  }
}

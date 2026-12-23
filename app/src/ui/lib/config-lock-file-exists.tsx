import { Chip } from "@heroui/react/chip"
import { Button } from '@heroui/react/button'
import * as React from 'react'


import { unlink } from 'fs/promises'

interface IConfigLockFileExistsProps {
  /**
   * The path to the lock file that's preventing a configuration
   * file update.
   */
  readonly lockFilePath: string

  /**
   * Called when the lock file has been deleted and the configuration
   * update can be retried
   */
  readonly onLockFileDeleted: () => void

  /**
   * Called if the lock file couldn't be deleted
   */
  readonly onError: (e: Error) => void
}

export class ConfigLockFileExists extends React.Component<IConfigLockFileExistsProps> {
  private onDeleteLockFile = async () => {
    try {
      await unlink(this.props.lockFilePath)
    } catch (e) {
      // We don't care about failure to unlink due to the
      // lock file not existing any more
      if (e.code !== 'ENOENT') {
        this.props.onError(e)
        return
      }
    }

    this.props.onLockFileDeleted()
  }
  public render() {
    return (
      <div className="config-lock-file-exists-component">
        <p>
          Failed to update Git configuration file. A lock file already exists at{' '}
          <Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>{this.props.lockFilePath}</Chip>.
        </p>
        <p>
          This can happen if another tool is currently modifying the Git
          configuration or if a Git process has terminated earlier without
          cleaning up the lock file. Do you want to{' '}
          <Button
            variant="ghost"
            className="link-button-component"
            onClick={this.onDeleteLockFile}
          >
            delete the lock file
          </Button>{' '}
          and try again?
        </p>
      </div>
    )
  }
}

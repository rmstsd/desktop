import { formatPath } from '../../lib/path'
import { Button, Typography } from 'antd'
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
          无法更新 Git 配置文件。锁文件
          <Typography.Text code={true}>
            {formatPath(this.props.lockFilePath)}
          </Typography.Text>
          已存在。
        </p>
        <p>
          其他工具可能正在修改 Git 配置，也可能是之前的 Git
          进程退出时未清理锁文件。是否要
          <Button
            type="link"
            className="link-button-component"
            style={{ paddingInline: 0 }}
            onClick={this.onDeleteLockFile}
          >
            删除锁文件
          </Button>
          并重试？
        </p>
      </div>
    )
  }
}

import { Button } from 'antd'
import * as React from 'react'

import { Repository } from '../../models/repository'
import { revealInFileManager } from '../../lib/app-shell'

import { RevealInFileManagerLabel } from '../lib/context-menu'

interface IBinaryFileProps {
  readonly repository: Repository
  readonly path: string
  readonly disabled?: boolean
}

/** represents the default view for a file that we cannot render a diff for */
export class BinaryFile extends React.Component<IBinaryFileProps, {}> {
  private reveal = () => {
    revealInFileManager(this.props.repository, this.props.path)
  }

  public render() {
    return (
      <div className="content-surface panel binary binary-file-diff" id="diff">
        <div className="image-header">此二进制文件已更改。</div>
        <div className="image-header">
          <Button
            type="text"
            className="link-button-component"
            disabled={this.props.disabled}
            onClick={this.reveal}
          >
            {RevealInFileManagerLabel}
          </Button>
        </div>
      </div>
    )
  }
}

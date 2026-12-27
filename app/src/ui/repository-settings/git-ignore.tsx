import { Chip } from '../lib/antd-ui/chip'
import { Button } from '../lib/antd-ui/button'
import { showEditMenu } from '../lib/edit-menu'
import { TextArea } from '../lib/antd-ui/textarea'
import { Label } from '../lib/antd-ui/label'
import { controlAttributes } from '../lib/aria-types'
import { Modal } from '../lib/antd-ui/modal'
import * as React from 'react'



interface IGitIgnoreProps {
  readonly text: string | null
  readonly onIgnoreTextChanged: (text: string) => void
  readonly onShowExamples: () => void
}

/** A view for creating or modifying the repository's gitignore file */
export class GitIgnore extends React.Component<IGitIgnoreProps, {}> {
  public render() {
    return (
      <Modal.Body className="dialog-content">
        <p id="ignored-files-description">
          正在编辑 <Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>.gitignore</Chip>。此文件指定 Git
          应忽略哪些未跟踪的文件。已跟踪的文件不受影响。
          <Button
            variant="ghost"
            className="link-button-component"
            onClick={this.props.onShowExamples}
          >
            了解 .gitignore 文件
          </Button>
        </p>

        <Label className="text-area-component">
          <TextArea
            className="gitignore"
            rows={3}
            placeholder="忽略的文件"
            value={this.props.text || ''}
            onContextMenu={showEditMenu}
            onChange={event => {
              this.props.onIgnoreTextChanged(event.currentTarget.value)
            }}
            {...controlAttributes({
              label: '忽略的文件',
              describedby: 'ignored-files-description',
            })}
          />
        </Label>
      </Modal.Body>
    )
  }
}

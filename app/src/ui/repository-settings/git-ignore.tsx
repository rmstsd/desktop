import { Button, Flex, Input } from 'antd'
import { dialogStyles } from '../lib/antd-theme'
import { showEditMenu } from '../lib/edit-menu'

import { controlAttributes } from '../lib/aria-types'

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
      <Flex className="dialog-content" vertical style={dialogStyles.body}>
        <p id="ignored-files-description">
          正在编辑 <em>.gitignore</em>。此文件指定 Git
          应忽略哪些未跟踪的文件。已跟踪的文件不受影响。
          <Button
            type="text"
            className="link-button-component"
            onClick={this.props.onShowExamples}
          >
            了解 .gitignore 文件
          </Button>
        </p>

        <Input.TextArea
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
      </Flex>
    )
  }
}

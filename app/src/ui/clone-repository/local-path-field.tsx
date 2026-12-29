import * as React from 'react'
import { Button, Form, Input, Space } from 'antd'
import { showEditMenu } from '../lib/edit-menu'

interface ILocalPathFieldProps {
  readonly path: string
  readonly onPathChanged: (path: string) => void
  readonly onChooseDirectory: () => Promise<string | undefined>
}

export function LocalPathField({
  path,
  onPathChanged,
  onChooseDirectory,
}: ILocalPathFieldProps) {
  return (
    <Form.Item
      className="clone-local-path-field"
      label="本地路径"
      style={{ marginBottom: 0 }}
    >
      <Space.Compact className="clone-local-path-picker" block={true}>
        <Input
          value={path}
          placeholder="仓库路径"
          spellCheck={false}
          onChange={event => onPathChanged(event.target.value)}
          onContextMenu={showEditMenu}
        />
        <Button onClick={onChooseDirectory}>选择</Button>
      </Space.Compact>
    </Form.Item>
  )
}

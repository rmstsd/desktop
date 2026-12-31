import * as React from 'react'
import { Button, Flex, Form, Input } from 'antd'
import { formatPath } from '../../lib/path'
import { desktopToken as token } from '../lib/antd-theme'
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
      htmlFor="clone-local-path"
      style={{ marginBottom: 0 }}
    >
      <Flex
        className="clone-local-path-picker"
        align="center"
        gap={token.marginXS}
      >
        <Input
          id="clone-local-path"
          style={{ flex: 1, minWidth: 0 }}
          value={formatPath(path)}
          placeholder="仓库路径"
          spellCheck={false}
          onChange={event => onPathChanged(event.target.value)}
          onContextMenu={showEditMenu}
        />
        <Button onClick={onChooseDirectory}>选择</Button>
      </Flex>
    </Form.Item>
  )
}

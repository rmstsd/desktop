import * as React from 'react'
import { Flex, Form, Input, Typography } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import { showEditMenu } from '../lib/edit-menu'
import { LocalPathField } from './local-path-field'

interface ICloneGenericRepositoryProps {
  readonly url: string
  readonly path: string
  readonly onPathChanged: (path: string) => void
  readonly onUrlChanged: (url: string) => void
  readonly onChooseDirectory: () => Promise<string | undefined>
}

/** 通过 URL 或用户名/仓库名克隆仓库。 */
export class CloneGenericRepository extends React.Component<ICloneGenericRepositoryProps> {
  public render() {
    return (
      <Flex
        className="clone-repository-url-panel"
        vertical={true}
        gap={token.marginLG}
        style={{ padding: token.paddingLG }}
      >
        <Form.Item
          className="clone-repository-url-field"
          label="仓库 URL 或用户名/仓库名"
          extra={
            <>
              例如 <Typography.Text code={true}>hubot/cool-repo</Typography.Text>
            </>
          }
          style={{ marginBottom: 0 }}
        >
          <Input
            autoFocus={true}
            value={this.props.url}
            placeholder="仓库 URL 或用户名/仓库名"
            spellCheck={false}
            onChange={event => this.props.onUrlChanged(event.target.value)}
            onContextMenu={showEditMenu}
          />
        </Form.Item>
        <LocalPathField
          path={this.props.path}
          onPathChanged={this.props.onPathChanged}
          onChooseDirectory={this.props.onChooseDirectory}
        />
      </Flex>
    )
  }
}

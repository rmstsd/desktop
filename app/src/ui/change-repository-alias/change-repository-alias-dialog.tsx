import { Button, Flex, Form, Input, Typography } from 'antd'
import { dialogStyles } from '../lib/antd-theme'
import { ModalHost } from '../window/modal-host'

import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { showEditMenu } from '../lib/edit-menu'

import * as React from 'react'

import { Dispatcher } from '../dispatcher'
import { nameOf, Repository } from '../../models/repository'

interface IChangeRepositoryAliasProps {
  readonly dispatcher: Dispatcher
  readonly onDismissed: () => void
  readonly repository: Repository
}

interface IChangeRepositoryAliasState {
  readonly newAlias: string
}

export class ChangeRepositoryAlias extends React.Component<
  IChangeRepositoryAliasProps,
  IChangeRepositoryAliasState
> {
  public constructor(props: IChangeRepositoryAliasProps) {
    super(props)

    this.state = { newAlias: props.repository.alias ?? props.repository.name }
  }

  public render() {
    const repository = this.props.repository
    const verb = repository.alias === null ? '创建' : '更改'

    return (
      <ModalHost
        id="change-repository-alias"
        onDismissed={this.props.onDismissed}
        onSubmit={this.changeAlias}
        ariaDescribedBy="change-repository-alias-description"
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Flex className="dialog-header" style={dialogStyles.header}>
              <Typography.Title
                id={headingId}
                level={4}
                style={dialogStyles.heading}
              >{`${verb}仓库别名`}</Typography.Title>
              <Button
                type="text"
                size="small"
                className="close"
                onClick={dismiss}
              >
                <span className="sr-only">关闭</span>
                <Octicon symbol={closeIcon} />
              </Button>
            </Flex>
            <Form layout="vertical" onFinish={() => submit()} onReset={dismiss}>
              <Flex
                className="dialog-content"
                vertical
                style={dialogStyles.body}
              >
                <p id="change-repository-alias-description">
                  为仓库“{nameOf(repository)}”设置一个新别名。
                </p>
                <p>
                  <Input
                    spellCheck={false}
                    onContextMenu={showEditMenu}
                    value={this.state.newAlias}
                    onChange={event =>
                      this.onNameChanged(event.currentTarget.value)
                    }
                  />
                </p>
                {repository.gitHubRepository !== null && (
                  <p className="description">
                    设置别名不会更改 GitHub 上的仓库名称。
                  </p>
                )}
              </Flex>

              <Flex className="dialog-footer" style={dialogStyles.footer}>
                <Button htmlType="reset">取消</Button>
                <Button
                  type="primary"
                  htmlType="submit"
                  disabled={this.state.newAlias.length === 0}
                >{`${verb}别名`}</Button>
              </Flex>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private onNameChanged = (newAlias: string) => {
    this.setState({ newAlias })
  }

  private changeAlias = () => {
    this.props.dispatcher.changeRepositoryAlias(
      this.props.repository,
      this.state.newAlias
    )
    this.props.onDismissed()
  }
}

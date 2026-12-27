import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { showEditMenu } from '../lib/edit-menu'
import { TextField } from '../lib/antd-ui/textfield'
import { Input } from '../lib/antd-ui/input'
import { controlAttributes } from '../lib/aria-types'
import { Modal } from '../lib/antd-ui/modal'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button } from '../lib/antd-ui/button'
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
            <Modal.Header className="dialog-header">
              <Modal.Heading
                level={1}
                id={headingId}
              >{`${verb}仓库别名`}</Modal.Heading>
              <Button
                variant="ghost"
                size="sm"
                className="close"
                onPress={dismiss}
              >
                <span className="sr-only">关闭</span>
                <Octicon symbol={closeIcon} />
              </Button>
            </Modal.Header>
            <Form onSubmit={submit} onReset={dismiss}>
              <Fieldset>
                <Modal.Body className="dialog-content">
                  <p id="change-repository-alias-description">
                    为仓库“{nameOf(repository)}”设置一个新别名。
                  </p>
                  <p>
                    <TextField
                      className="text-box-component"
                      onChange={this.onNameChanged}
                      value={this.state.newAlias}
                      {...controlAttributes({ label: '别名' })}
                    >
                      <Input spellCheck={false} onContextMenu={showEditMenu} />
                    </TextField>
                  </p>
                  {repository.gitHubRepository !== null && (
                    <p className="description">
                      设置别名不会更改 GitHub 上的仓库名称。
                    </p>
                  )}
                </Modal.Body>

                <Modal.Footer className="dialog-footer">
                  <ButtonGroup className="button-group">
                    <Button
                      variant="secondary"
                      className="button-component"
                      type="reset"
                    >
                      取消
                    </Button>
                    <Button
                      variant="primary"
                      className="button-component"
                      type="submit"
                      isDisabled={this.state.newAlias.length === 0}
                    >{`${verb}别名`}</Button>
                  </ButtonGroup>
                </Modal.Footer>
              </Fieldset>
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

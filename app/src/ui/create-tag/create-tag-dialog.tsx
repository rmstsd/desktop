import { Chip } from '../lib/antd-ui/chip'
import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { x as closeIcon } from '../octicons/octicons.generated'
import { Spinner } from '../lib/antd-ui/spinner'

import { Alert } from '../lib/antd-ui/alert'
import { stop as stopIcon } from '../octicons/octicons.generated'
import { Octicon } from '../octicons'
import { Modal } from '../lib/antd-ui/modal'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button } from '../lib/antd-ui/button'
import * as React from 'react'

import { Repository } from '../../models/repository'
import { Dispatcher } from '../dispatcher'

import { startTimer } from '../lib/timing'

import { RefNameTextBox } from '../lib/ref-name-text-box'
import { enablePreviousTagSuggestions } from '../../lib/feature-flag'

interface ICreateTagProps {
  readonly repository: Repository
  readonly dispatcher: Dispatcher
  readonly onDismissed: () => void
  readonly targetCommitSha: string
  readonly initialName?: string
  readonly localTags: Map<string, string> | null
}

interface ICreateTagState {
  readonly tagName: string

  /**
   * Note: once tag creation has been initiated this value stays at true
   * and will never revert to being false. If the tag creation operation
   * fails this dialog will still be dismissed and an error dialog will be
   * shown in its place.
   */
  readonly isCreatingTag: boolean
  readonly previousTags: Array<string> | null
}

const MaxTagNameLength = 245

/** The Create Tag component. */
export class CreateTag extends React.Component<
  ICreateTagProps,
  ICreateTagState
> {
  public constructor(props: ICreateTagProps) {
    super(props)

    this.state = {
      tagName: props.initialName || '',
      isCreatingTag: false,
      previousTags: this.getExistingTagsFiltered(),
    }
  }

  public render() {
    const error = this.getCurrentError()
    const disabled = error !== null || this.state.tagName.length === 0

    return (
      <ModalHost
        id="create-tag"
        onDismissed={this.props.onDismissed}
        onSubmit={this.createTag}
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                创建标签
              </Modal.Heading>
              {this.state.isCreatingTag && (
                <Spinner className="icon" size="sm" />
              )}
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
              <Fieldset
                render={props => (
                  <fieldset {...props} disabled={this.state.isCreatingTag} />
                )}
              >
                {error && (
                  <Alert
                    status="danger"
                    className="dialog-banner dialog-error"
                    role="alert"
                  >
                    <Octicon symbol={stopIcon} />
                    <Alert.Content>{error}</Alert.Content>
                  </Alert>
                )}

                <Modal.Body className="dialog-content">
                  <RefNameTextBox
                    label="标签名称"
                    initialValue={this.props.initialName}
                    onValueChange={this.updateTagName}
                  />

                  {this.renderPreviousTags()}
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
                      isDisabled={disabled}
                    >
                      创建标签
                    </Button>
                  </ButtonGroup>
                </Modal.Footer>
              </Fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private renderPreviousTags() {
    if (!enablePreviousTagSuggestions()) {
      return null
    }

    const { localTags } = this.props
    const { previousTags, tagName } = this.state

    if (previousTags === null || localTags === null || localTags.size === 0) {
      return null
    }

    const lastThreeTags = previousTags.slice(-3)

    return (
      <>
        <p>已有标签</p>
        {lastThreeTags.length === 0 ? (
          <p>没有与“{tagName}”匹配的标签</p>
        ) : (
          lastThreeTags.map((item: string, index: number) => (
            <Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>{item}</Chip>
          ))
        )}
      </>
    )
  }

  private getCurrentError(): React.JSX.Element | null {
    if (this.state.tagName.length > MaxTagNameLength) {
      return <>标签名称不能超过 {MaxTagNameLength} 个字符。</>
    }

    const alreadyExists =
      this.props.localTags && this.props.localTags.has(this.state.tagName)
    if (alreadyExists) {
      return (
        <>
          已存在名为 <Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>{this.state.tagName}</Chip> 的标签。
        </>
      )
    }

    return null
  }

  private getExistingTagsFiltered(filter: string = ''): Array<string> | null {
    if (this.props.localTags === null) {
      return null
    }
    const previousTags = Array.from(this.props.localTags.keys())
    return previousTags.filter(item => item.includes(filter))
  }

  private updateTagName = (tagName: string) => {
    this.setState({
      tagName,
      previousTags: this.getExistingTagsFiltered(tagName),
    })
  }

  private createTag = async () => {
    const name = this.state.tagName
    const repository = this.props.repository

    if (name.length > 0) {
      this.setState({ isCreatingTag: true })

      const timer = startTimer('create tag', repository)
      await this.props.dispatcher.createTag(
        repository,
        name,
        this.props.targetCommitSha
      )
      timer.done()

      this.props.onDismissed()
    }
  }
}

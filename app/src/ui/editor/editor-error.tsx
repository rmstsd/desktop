import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button } from '../lib/antd-ui/button'
import { interceptFormClick } from '../dialog/form-actions'
import { Modal } from '../lib/antd-ui/modal'
import * as React from 'react'

import { shell } from '../../lib/app-shell'
import { suggestedExternalEditor } from '../../lib/editors/shared'

interface IEditorErrorProps {
  /**
   * Event triggered when the dialog is dismissed by the user in the
   * ways described in the Dialog component's dismissable prop.
   */
  readonly onDismissed: () => void

  /**
   * Event to trigger if the user navigates to the Preferences dialog
   */
  readonly showPreferencesDialog: () => void

  /**
   * The text to display to the user relating to this error.
   */
  readonly message: string

  /** Render the "Install ${Default}" link as the default action */
  readonly suggestDefaultEditor?: boolean

  /** Render the "Open Preferences" link as the default action */
  readonly viewPreferences?: boolean
}

/**
 * A dialog indicating something went wrong with launching an external editor,
 * with guidance to get the user back to a happy places
 */
export class EditorError extends React.Component<IEditorErrorProps, {}> {
  public constructor(props: IEditorErrorProps) {
    super(props)
  }

  private onExternalLink = () => {
    shell.openExternal(suggestedExternalEditor.url)
  }

  private onShowPreferencesDialog = (
    e: React.MouseEvent<HTMLButtonElement>
  ) => {
    e.preventDefault()
    this.props.onDismissed()
    this.props.showPreferencesDialog()
  }

  private renderFooter() {
    const { viewPreferences, suggestDefaultEditor } = this.props

    if (viewPreferences) {
      return (
        <Modal.Footer className="dialog-footer">
          <ButtonGroup className="button-group">
            <Button
              variant="secondary"
              className="button-component"
              type="reset"
              render={interceptFormClick(this.onShowPreferencesDialog)}
            >
              打开设置
            </Button>
            <Button
              variant="primary"
              className="button-component"
              type="submit"
            >
              关闭
            </Button>
          </ButtonGroup>
        </Modal.Footer>
      )
    } else if (suggestDefaultEditor) {
      return (
        <Modal.Footer className="dialog-footer">
          <ButtonGroup className="button-group">
            <Button
              variant="secondary"
              className="button-component"
              type="reset"
              render={interceptFormClick(this.onExternalLink)}
            >{`下载 ${suggestedExternalEditor.name}`}</Button>
            <Button
              variant="primary"
              className="button-component"
              type="submit"
            >
              关闭
            </Button>
          </ButtonGroup>
        </Modal.Footer>
      )
    }

    return (
      <Modal.Footer className="dialog-footer">
        <ButtonGroup className="button-group">
          <Button variant="primary" className="button-component" type="submit">
            关闭
          </Button>
        </ButtonGroup>
      </Modal.Footer>
    )
  }

  public render() {
    const title = '无法打开外部编辑器'

    return (
      <ModalHost
        id="external-editor-error"
        onDismissed={this.props.onDismissed}
        onSubmit={this.props.onDismissed}
        className="error"
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                {title}
              </Modal.Heading>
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
                  <p>{this.props.message}</p>
                </Modal.Body>
                {this.renderFooter()}
              </Fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }
}

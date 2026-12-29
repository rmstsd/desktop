import { Flex, Typography, Button, Form } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'

import { ModalHost } from '../window/modal-host'

import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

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
        <Flex
          className="dialog-footer"
          justify="end"
          gap={token.marginXS}
          wrap={true}
          style={{
            padding: `${token.paddingSM}px ${token.paddingLG}px`,
            background: token.colorBgLayout,
            borderTop: `${token.lineWidth}px solid ${token.colorBorderSecondary}`,
          }}
        >
          <Flex
            className="editor-preferences-actions"
            gap={token.marginXS}
            justify="end"
            wrap={true}
          >
            <Button
              type="default"
              htmlType="reset"
              onClickCapture={this.onShowPreferencesDialog}
            >
              打开设置
            </Button>
            <Button type="primary" htmlType="submit">
              关闭
            </Button>
          </Flex>
        </Flex>
      )
    } else if (suggestDefaultEditor) {
      return (
        <Flex
          className="dialog-footer"
          justify="end"
          gap={token.marginXS}
          wrap={true}
          style={{
            padding: `${token.paddingSM}px ${token.paddingLG}px`,
            background: token.colorBgLayout,
            borderTop: `${token.lineWidth}px solid ${token.colorBorderSecondary}`,
          }}
        >
          <Flex
            className="editor-help-actions"
            gap={token.marginXS}
            justify="end"
            wrap={true}
          >
            <Button
              type="default"
              htmlType="reset"
              onClickCapture={this.onExternalLink}
            >{`下载 ${suggestedExternalEditor.name}`}</Button>
            <Button type="primary" htmlType="submit">
              关闭
            </Button>
          </Flex>
        </Flex>
      )
    }

    return (
      <Flex
        className="dialog-footer"
        justify="end"
        gap={token.marginXS}
        wrap={true}
        style={{
          padding: `${token.paddingSM}px ${token.paddingLG}px`,
          background: token.colorBgLayout,
          borderTop: `${token.lineWidth}px solid ${token.colorBorderSecondary}`,
        }}
      >
        <Flex
          className="editor-error-actions"
          gap={token.marginXS}
          justify="end"
          wrap={true}
        >
          <Button type="primary" htmlType="submit">
            关闭
          </Button>
        </Flex>
      </Flex>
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
            <Flex
              className="dialog-header"
              align="center"
              gap={token.marginXS}
              style={{
                padding: `${token.paddingSM}px ${token.paddingLG}px`,
                height: 'auto',
              }}
            >
              <Typography.Title
                id={headingId}
                level={5}
                style={{ margin: 0, flex: 1, minWidth: 0 }}
              >
                {title}
              </Typography.Title>
              <Button
                type="text"
                size="small"
                className="close"
                onClick={dismiss}
                title="关闭"
              >
                <span className="sr-only">关闭</span>
                <Octicon symbol={closeIcon} />
              </Button>
            </Flex>
            <Form onFinish={() => submit()} onReset={dismiss} layout="vertical">
              <Flex
                className="editor-error-body"
                vertical={true}
                style={{ flex: '1 1 auto', minWidth: 0, minHeight: 0 }}
              >
                <Flex
                  className="dialog-content"
                  vertical={true}
                  gap={token.marginSM}
                  style={{
                    padding: token.paddingLG,
                    paddingTop: token.paddingXS,
                    minWidth: 0,
                    overflow: 'auto',
                  }}
                >
                  <p>{this.props.message}</p>
                </Flex>
                {this.renderFooter()}
              </Flex>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }
}

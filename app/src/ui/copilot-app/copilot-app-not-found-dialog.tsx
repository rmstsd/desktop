import { Button, Flex, Form, Typography } from 'antd'
import { dialogStyles } from '../lib/antd-theme'
import { ModalHost } from '../window/modal-host'

import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { openExternalLink } from '../lib/open-external-link'

import * as React from 'react'
import { copilotAppMarketingUrl } from '../../lib/copilot-app'

interface ICopilotAppNotFoundDialogProps {
  readonly onDismissed: () => void
  readonly showPreferencesDialog: () => void
}

/** Help the user install or configure GitHub Copilot when it cannot be found. */
export class CopilotAppNotFoundDialog extends React.Component<ICopilotAppNotFoundDialogProps> {
  private onShowPreferences = () => {
    this.props.onDismissed()
    this.props.showPreferencesDialog()
  }

  public render() {
    return (
      <ModalHost
        id="copilot-app"
        onDismissed={this.props.onDismissed}
        onSubmit={this.props.onDismissed}
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Flex className="dialog-header" style={dialogStyles.header}>
              <Typography.Title
                id={headingId}
                level={4}
                style={dialogStyles.heading}
              >
                GitHub Copilot
              </Typography.Title>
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
                <p>
                  在本机上找不到 GitHub Copilot 应用。你可以
                  <Typography.Link
                    href={copilotAppMarketingUrl}
                    onClick={openExternalLink}
                  >
                    下载 GitHub Copilot
                  </Typography.Link>
                  ，体验 GitHub 原生的智能体辅助开发功能。
                </p>
                <p>
                  如果已安装，请在
                  <Button
                    type="text"
                    className="link-button-component"
                    onClick={this.onShowPreferences}
                  >
                    设置
                  </Button>
                  中指定应用的位置。
                </p>
              </Flex>
              <Flex className="dialog-footer" style={dialogStyles.footer}>
                <Button type="primary" htmlType="submit">
                  关闭
                </Button>
              </Flex>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }
}

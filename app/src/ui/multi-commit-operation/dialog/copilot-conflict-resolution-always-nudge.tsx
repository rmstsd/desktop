import { Button, Flex, Form, Typography } from 'antd'
import { desktopToken as token } from '../../lib/antd-theme'
import { ModalHost } from '../../window/modal-host'
import { Octicon } from '../../octicons'
import { x as closeIcon } from '../../octicons/octicons.generated'

import * as React from 'react'

interface ICopilotConflictResolutionAlwaysNudgeProps {
  readonly onAlwaysUseCopilot: () => void
  readonly onDecline: () => void
  readonly onDismissed: () => void
}

/**
 * Dialog nudging the user to enable the "Always use Copilot when conflicts are
 * detected" setting after they've used Copilot conflict resolution multiple
 * times in a row.
 */
export class CopilotConflictResolutionAlwaysNudge extends React.Component<ICopilotConflictResolutionAlwaysNudgeProps> {
  private onYes = () => {
    this.props.onAlwaysUseCopilot()
  }

  private onNo = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault()
    this.props.onDecline()
  }

  public render() {
    return (
      <ModalHost
        id="copilot-conflict-resolution-always-nudge"
        onDismissed={this.props.onDismissed}
        onSubmit={this.onYes}
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Flex
              className="dialog-header"
              align="center"
              gap={token.marginXS}
              style={{ padding: `${token.paddingSM}px ${token.paddingLG}px` }}
            >
              <Typography.Title
                level={5}
                id={headingId}
                style={{ margin: 0, flex: 1 }}
              >
                始终使用 Copilot 解决冲突吗？
              </Typography.Title>
              <Button
                type="text"
                size="small"
                className="close"
                title="关闭"
                onClick={dismiss}
                icon={<Octicon symbol={closeIcon} />}
              />
            </Flex>
            <Form layout="vertical" onFinish={() => submit()} onReset={dismiss}>
              <Flex
                vertical
                gap={token.marginSM}
                style={{
                  padding: token.paddingLG,
                  paddingTop: token.paddingXS,
                  overflow: 'auto',
                }}
              >
                <p>
                  以后检测到冲突时，是否自动使用 Copilot 解决？你可以随时在
                  Copilot 设置中更改此选项。
                </p>
              </Flex>
              <Flex
                justify="end"
                align="center"
                gap={token.marginXS}
                wrap
                style={{
                  padding: `${token.paddingSM}px ${token.paddingLG}px`,
                  background: token.colorBgLayout,
                  borderTop: `1px solid ${token.colorBorderSecondary}`,
                }}
              >
                <Button htmlType="reset" onClickCapture={this.onNo}>
                  暂不启用
                </Button>
                <Button type="primary" htmlType="submit">
                  始终使用
                </Button>
              </Flex>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }
}

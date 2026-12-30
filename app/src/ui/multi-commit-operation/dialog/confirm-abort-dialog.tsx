import { Button, Flex, Form, Typography } from 'antd'
import { desktopToken as token } from '../../lib/antd-theme'
import {
  DialogPreferredFocusClassName,
  ModalHost,
} from '../../window/modal-host'
import { Octicon } from '../../octicons'
import { x as closeIcon } from '../../octicons/octicons.generated'

import * as React from 'react'

interface IConfirmAbortDialogProps {
  readonly operation: string
  readonly onReturnToConflicts: () => void
  readonly onConfirmAbort: () => Promise<void>
}

interface IConfirmAbortDialogState {
  readonly isAborting: boolean
}

export class ConfirmAbortDialog extends React.Component<
  IConfirmAbortDialogProps,
  IConfirmAbortDialogState
> {
  public constructor(props: IConfirmAbortDialogProps) {
    super(props)
    this.state = {
      isAborting: false,
    }
  }

  private onSubmit = async () => {
    this.setState({
      isAborting: true,
    })

    await this.props.onConfirmAbort()

    this.setState({
      isAborting: false,
    })
  }

  private onCancel = async () => {
    return this.props.onReturnToConflicts()
  }

  public render() {
    const { operation } = this.props
    return (
      <ModalHost
        id="abort-warning"
        onDismissed={this.onCancel}
        onSubmit={this.onSubmit}
        role="alertdialog"
        ariaDescribedBy="abort-operation-confirmation"
        className="warning"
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
                确认中止{operation}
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
            <Form layout="vertical">
              <fieldset
                disabled={this.state.isAborting}
                style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}
              >
                <Flex
                  vertical
                  gap={token.marginSM}
                  style={{
                    padding: token.paddingLG,
                    paddingTop: token.paddingXS,
                    overflow: 'auto',
                  }}
                >
                  <div
                    className="column-left abort-operation-confirmation"
                    id="abort-operation-confirmation"
                  >
                    <p>确定要中止此次{operation}吗？</p>
                    <p>
                      中止后，分支将恢复到操作前的状态，你为解决冲突所做的更改都会丢失。
                    </p>
                  </div>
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
                  <Button
                    className={DialogPreferredFocusClassName}
                    onClick={dismiss}
                  >
                    取消
                  </Button>
                  <Button
                    type="primary"
                    htmlType="button"
                    onClick={() => submit()}
                  >
                    中止{operation}
                  </Button>
                </Flex>
              </fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }
}

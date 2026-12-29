import { Button, Card, Flex, Form, Typography } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import { ModalHost } from '../window/modal-host'

import { x as closeIcon } from './octicons.generated'

import * as React from 'react'

import * as octicons from './octicons.generated'
import { Octicon, OcticonSymbolVariant, OcticonSymbolVariants } from '.'

interface IIconPreviewDialogProps {
  readonly onDismissed: () => void
}

export class IconPreviewDialog extends React.Component<IIconPreviewDialogProps> {
  public render() {
    return (
      <ModalHost
        id="octicons-preview-dialog"
        onDismissed={this.props.onDismissed}
        className="octicons-preview-dialog"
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
                图标预览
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
                className="icon-preview-body"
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
                  <Flex
                    className="icon-preview-gallery"
                    gap={token.marginSM}
                    wrap={true}
                  >
                    {Object.entries(octicons).map(([name, variants]) =>
                      this.renderIconVariants(name, variants)
                    )}
                  </Flex>
                </Flex>
              </Flex>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private renderIconVariants(name: string, icons: OcticonSymbolVariants) {
    return (
      <Card
        className="icon-preview-card"
        key={name}
        size="small"
        title={name}
        style={{ flex: '1 1 12em', minWidth: 0 }}
      >
        <Flex className="icon-size-variants" gap={token.marginSM} wrap={true}>
          {Object.entries(icons).map(([size, icon]) =>
            this.renderIcon(name, size, icon)
          )}
        </Flex>
      </Card>
    )
  }

  private renderIcon(name: string, height: string, icon: OcticonSymbolVariant) {
    const sizeText = `${icon.h}x${icon.w}`
    const title = `${name} - ${sizeText}`

    return (
      <Flex
        className="icon-size-sample"
        key={`${name}-${sizeText}`}
        vertical={true}
        align="center"
        gap={token.marginXXS}
      >
        <Octicon height={parseInt(height)} symbol={icon} title={title} />
        <Typography.Text type="secondary">{sizeText}</Typography.Text>
      </Flex>
    )
  }
}

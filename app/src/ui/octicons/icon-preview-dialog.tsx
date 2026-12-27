import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { Button } from '../lib/antd-ui/button'
import { x as closeIcon } from './octicons.generated'

import { Modal } from '../lib/antd-ui/modal'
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
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                Icon Preview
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
                  <ul className="octicons-preview-list">
                    {Object.entries(octicons).map(([name, variants]) =>
                      this.renderIconVariants(name, variants)
                    )}
                  </ul>
                </Modal.Body>
              </Fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private renderIconVariants(name: string, icons: OcticonSymbolVariants) {
    return (
      <li key={name}>
        <h2>{name}</h2>
        <ul>
          {Object.entries(icons).map(([size, icon]) =>
            this.renderIcon(name, size, icon)
          )}
        </ul>
      </li>
    )
  }

  private renderIcon(name: string, height: string, icon: OcticonSymbolVariant) {
    const sizeText = `${icon.h}x${icon.w}`
    const title = `${name} - ${sizeText}`

    return (
      <li key={`name-${sizeText}`}>
        <Octicon height={parseInt(height)} symbol={icon} title={title} />
        <small>{sizeText}</small>
      </li>
    )
  }
}

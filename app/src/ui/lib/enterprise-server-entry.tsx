import { Alert, Button, Form, Input, Spin } from 'antd'
import { formStyles } from './antd-theme'
import { showEditMenu } from './edit-menu'

import * as React from 'react'

interface IEnterpriseServerEntryProps {
  /**
   * An error which, if present, is presented to the
   * user in close proximity to the actions or input fields
   * related to the current step.
   */
  readonly error: Error | null

  /**
   * A value indicating whether or not the sign in store is
   * busy processing a request. While this value is true all
   * form inputs and actions save for a cancel action will
   * be disabled.
   */
  readonly loading: boolean

  /**
   * A callback which is invoked once the user has entered an
   * endpoint url and submitted it either by clicking on the submit
   * button or by submitting the form through other means (ie hitting Enter).
   */
  readonly onSubmit: (url: string) => void

  /** An array of additional buttons to render after the "Continue" button. */
  readonly additionalButtons?: ReadonlyArray<React.JSX.Element>
}

interface IEnterpriseServerEntryState {
  readonly serverAddress: string
}

/** An entry form for an Enterprise address. */
export class EnterpriseServerEntry extends React.Component<
  IEnterpriseServerEntryProps,
  IEnterpriseServerEntryState
> {
  public constructor(props: IEnterpriseServerEntryProps) {
    super(props)
    this.state = { serverAddress: '' }
  }

  public render() {
    const disableEntry = this.props.loading
    const disableSubmission =
      this.state.serverAddress.length === 0 || this.props.loading

    return (
      <Form
        layout="vertical"
        onFinish={this.onSubmit}
        className="form-component"
      >
        <Form.Item
          layout="vertical"
          label="企业服务器地址"
          htmlFor="enterprise-server-address"
          style={formStyles.item}
        >
          <Input
            placeholder="https://example.ghe.com"
            spellCheck={false}
            onContextMenu={showEditMenu}
            autoFocus
            value={this.state.serverAddress}
            disabled={disableEntry}
            onChange={event =>
              this.onServerAddressChanged(event.currentTarget.value)
            }
            id="enterprise-server-address"
          />
        </Form.Item>

        {this.props.error ? (
          <Alert type="error" showIcon description={this.props.error.message} />
        ) : null}

        <div className="actions enterprise-server-actions">
          <Button
            type="primary"
            htmlType="submit"
            className="button-component"
            disabled={disableSubmission}
          >
            {this.props.loading ? <Spin size="small" /> : null} 继续
          </Button>
          {this.props.additionalButtons}
        </div>
      </Form>
    )
  }

  private onServerAddressChanged = (serverAddress: string) => {
    this.setState({ serverAddress })
  }

  private onSubmit = () => {
    this.props.onSubmit(this.state.serverAddress)
  }
}

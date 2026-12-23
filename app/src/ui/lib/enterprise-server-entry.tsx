import { Alert } from '@heroui/react/alert'

import { Label } from '@heroui/react/label'
import { showEditMenu } from './edit-menu'
import { TextField } from '@heroui/react/textfield'
import { Input } from '@heroui/react/input'
import { Button } from '@heroui/react/button'
import { Spinner } from '@heroui/react/spinner'
import { Form } from '@heroui/react/form'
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
        className="form-component"
        onSubmit={event => {
          event.preventDefault()
          this.onSubmit()
        }}
      >
        <TextField
          className="text-box-component"
          onChange={this.onServerAddressChanged}
          autoFocus
          isDisabled={disableEntry}
        >
          <Label>企业服务器地址</Label>
          <Input
            placeholder="https://example.ghe.com"
            spellCheck={false}
            onContextMenu={showEditMenu}
          />
        </TextField>

        {this.props.error ? (
          <Alert status="danger" className="errors-component" role="alert">
            {this.props.error.message}
          </Alert>
        ) : null}

        <div className="actions">
          <Button
            variant="primary"
            className="button-component"
            type="submit"
            isDisabled={disableSubmission}
          >
            {this.props.loading ? <Spinner size="sm" color="current" /> : null}{' '}
            继续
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

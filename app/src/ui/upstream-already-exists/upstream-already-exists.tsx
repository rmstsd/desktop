import { Chip } from '../lib/antd-ui/chip'
import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { Modal } from '../lib/antd-ui/modal'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button } from '../lib/antd-ui/button'
import {
  cancelOnSubmit,
  afterClick,
  interceptFormClick,
  confirmAction,
} from '../dialog/form-actions'
import * as React from 'react'

import { Repository } from '../../models/repository'
import { IRemote } from '../../models/remote'

import { forceUnwrap } from '../../lib/fatal-error'
import { UpstreamRemoteName } from '../../lib/stores'

interface IUpstreamAlreadyExistsProps {
  readonly repository: Repository
  readonly existingRemote: IRemote

  readonly onDismissed: () => void

  /** Called when the user chooses to update the existing remote. */
  readonly onUpdate: (repository: Repository) => void

  /** Called when the user chooses to ignore the warning. */
  readonly onIgnore: (repository: Repository) => void
}

/**
 * The dialog shown when a repository is a fork but its upstream remote doesn't
 * point to the parent repository.
 */
export class UpstreamAlreadyExists extends React.Component<IUpstreamAlreadyExistsProps> {
  public render() {
    const name = this.props.repository.name
    const gitHubRepository = forceUnwrap(
      'A repository must have a GitHub repository to add an upstream remote',
      this.props.repository.gitHubRepository
    )
    const parent = forceUnwrap(
      'A repository must have a parent repository to add an upstream remote',
      gitHubRepository.parent
    )
    const parentName = parent.fullName
    const existingURL = this.props.existingRemote.url
    const replacementURL = parent.cloneURL
    return (
      <ModalHost
        onDismissed={this.props.onDismissed}
        onSubmit={this.onUpdate}
        className="warning"
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                {__DARWIN__
                  ? 'Upstream Already Exists'
                  : 'Upstream already exists'}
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
                  <p>
                    The repository <Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>{name}</Chip> is a fork of{' '}
                    <Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>{parentName}</Chip>, but its{' '}
                    <Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>{UpstreamRemoteName}</Chip> remote points elsewhere.
                  </p>
                  <ul>
                    <li>
                      Current: <Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>{existingURL}</Chip>
                    </li>
                    <li>
                      Expected: <Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>{replacementURL}</Chip>
                    </li>
                  </ul>
                  <p>
                    Would you like to update the remote to use the expected URL?
                  </p>
                </Modal.Body>
                <Modal.Footer className="dialog-footer">
                  <ButtonGroup className="button-group destructive">
                    <Button
                      variant="secondary"
                      className="button-component"
                      type="submit"
                      render={interceptFormClick(
                        afterClick(this.onIgnore, cancelOnSubmit)
                      )}
                    >
                      Ignore
                    </Button>
                    <Button
                      variant="primary"
                      className="button-component"
                      type="button"
                      onClick={confirmAction}
                    >
                      Update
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

  private onUpdate = () => {
    this.props.onUpdate(this.props.repository)
    this.props.onDismissed()
  }

  private onIgnore = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault()
    this.props.onIgnore(this.props.repository)
    this.props.onDismissed()
  }
}

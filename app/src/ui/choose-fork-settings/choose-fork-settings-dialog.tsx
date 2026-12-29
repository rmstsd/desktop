import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { Radio } from '../lib/antd-ui/radio'
import { Label } from '../lib/antd-ui/label'
import { RadioGroup } from '../lib/antd-ui/radio-group'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { Modal } from '../lib/antd-ui/modal'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button } from '../lib/antd-ui/button'
import * as React from 'react'

import {
  RepositoryWithForkedGitHubRepository,
  getForkContributionTarget,
} from '../../models/repository'
import { Dispatcher } from '../dispatcher'

import { ForkContributionTarget } from '../../models/workflow-preferences'

import { ForkSettingsDescription } from '../repository-settings/fork-contribution-target-description'
import { ForkLabel } from '../forks/fork-label'

interface IChooseForkSettingsProps {
  readonly dispatcher: Dispatcher
  /**
   * The current repository.
   * It needs to be a forked GitHub-based repository
   */
  readonly repository: RepositoryWithForkedGitHubRepository
  /**
   * Event triggered when the dialog is dismissed by the user.
   * This happens both when the user clicks on "Continue" to
   * save their changes or when they click on "Cancel".
   */
  readonly onDismissed: () => void
}

interface IChooseForkSettingsState {
  /** The currently selected ForkContributionTarget value */
  readonly forkContributionTarget: ForkContributionTarget
}

export class ChooseForkSettings extends React.Component<
  IChooseForkSettingsProps,
  IChooseForkSettingsState
> {
  public constructor(props: IChooseForkSettingsProps) {
    super(props)

    this.state = {
      forkContributionTarget: getForkContributionTarget(props.repository),
    }
  }

  public render() {
    const items = [
      {
        title: '向上游仓库贡献代码',
        description: (
          <>
            GitHub Desktop 会帮你向{' '}
            <strong>
              {this.props.repository.gitHubRepository.parent.fullName}
            </strong>{' '}
            贡献代码。
          </>
        ),
        key: ForkContributionTarget.Parent,
      },
      {
        title: '用于个人开发',
        description: (
          <>
            GitHub Desktop 会帮你向{' '}
            <strong>{this.props.repository.gitHubRepository.fullName}</strong>{' '}
            贡献代码。
          </>
        ),
        key: ForkContributionTarget.Self,
      },
    ]

    return (
      <ModalHost
        id="fork-settings"
        onDismissed={this.props.onDismissed}
        onSubmit={this.onSubmit}
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                <>
                  你打算如何使用这个
                  <ForkLabel />？
                </>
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
                  <div className="row-component fork-contribution-options">
                    <Fieldset className="vertical-segmented-control">
                      <Fieldset.Legend id="vertical-segment-control-label">
                        请选择此仓库的用途
                      </Fieldset.Legend>
                      <RadioGroup
                        className="vertical-segmented-control"
                        value={String(this.state.forkContributionTarget)}
                        onChange={value => {
                          const selected = items.find(
                            option => String(option.key) === value
                          )
                          if (selected !== undefined) {
                            this.onSelectionChanged(selected.key)
                          }
                        }}
                      >
                        {items.map(item => (
                          <Radio
                            className="radio-button-component"
                            key={item.key}
                            value={String(item.key)}
                            inputRef={input => {
                              if (input)
                                input.tabIndex =
                                  item.key === this.state.forkContributionTarget
                                    ? 0
                                    : -1
                            }}
                          >
                            <Radio.Content
                              onDoubleClick={event =>
                                event.currentTarget
                                  .closest('form')
                                  ?.requestSubmit()
                              }
                            >
                              <Radio.Control>
                                <Radio.Indicator />
                              </Radio.Control>
                              <Label>
                                <div className="title">{item.title}</div>
                                {'description' in item && item.description && (
                                  <p>{item.description}</p>
                                )}
                              </Label>
                            </Radio.Content>
                          </Radio>
                        ))}
                      </RadioGroup>
                    </Fieldset>
                  </div>
                  <div className="row-component fork-settings-explanation">
                    <ForkSettingsDescription
                      repository={this.props.repository}
                      forkContributionTarget={this.state.forkContributionTarget}
                    />
                  </div>
                </Modal.Body>

                <Modal.Footer className="dialog-footer">
                  <ButtonGroup className="button-group">
                    <Button
                      variant="secondary"
                      className="button-component"
                      type="reset"
                    >
                      取消
                    </Button>
                    <Button
                      variant="primary"
                      className="button-component"
                      type="submit"
                    >
                      继续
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

  private onSelectionChanged = (value: ForkContributionTarget) => {
    this.setState({
      forkContributionTarget: value,
    })
  }

  private onSubmit = async () => {
    this.props.dispatcher.updateRepositoryWorkflowPreferences(
      this.props.repository,
      {
        forkContributionTarget: this.state.forkContributionTarget,
      }
    )
    this.props.onDismissed()
  }
}

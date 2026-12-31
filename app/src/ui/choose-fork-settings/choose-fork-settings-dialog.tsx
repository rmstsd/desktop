import { Button, Flex, Form, Radio, Typography } from 'antd'
import { dialogStyles, formStyles } from '../lib/antd-theme'
import { ModalHost } from '../window/modal-host'

import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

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
            <Flex className="dialog-header" style={dialogStyles.header}>
              <Typography.Title
                id={headingId}
                level={4}
                style={dialogStyles.heading}
              >
                <>
                  你打算如何使用这个
                  <ForkLabel />？
                </>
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
                <div className="row-component fork-contribution-options">
                  <fieldset
                    className="vertical-segmented-control"
                    style={formStyles.fieldset}
                  >
                    <legend
                      id="vertical-segment-control-label"
                      style={formStyles.legend}
                    >
                      请选择此仓库的用途
                    </legend>
                    <Radio.Group
                      className="vertical-segmented-control"
                      value={this.state.forkContributionTarget}
                      onChange={event =>
                        this.onSelectionChanged(event.target.value)
                      }
                    >
                      {items.map(item => (
                        <Radio
                          className="radio-button-component"
                          key={item.key}
                          value={item.key}
                          tabIndex={
                            item.key === this.state.forkContributionTarget
                              ? 0
                              : -1
                          }
                        >
                          <div className="title">{item.title}</div>
                          {'description' in item && item.description && (
                            <p>{item.description}</p>
                          )}
                        </Radio>
                      ))}
                    </Radio.Group>
                  </fieldset>
                </div>
                <div className="row-component fork-settings-explanation">
                  <ForkSettingsDescription
                    repository={this.props.repository}
                    forkContributionTarget={this.state.forkContributionTarget}
                  />
                </div>
              </Flex>

              <Flex className="dialog-footer" style={dialogStyles.footer}>
                <Button htmlType="reset">取消</Button>
                <Button type="primary" htmlType="submit">
                  继续
                </Button>
              </Flex>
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

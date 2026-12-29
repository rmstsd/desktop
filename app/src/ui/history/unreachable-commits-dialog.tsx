import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { Tabs } from '../lib/antd-ui/tabs'
import { Link } from '../lib/antd-ui/link'
import { openExternalLink } from '../lib/open-external-link'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button } from '../lib/antd-ui/button'
import { Modal } from '../lib/antd-ui/modal'
import * as React from 'react'

import { Commit } from '../../models/commit'
import { CommitList } from './commit-list'

import { Account } from '../../models/account'

export enum UnreachableCommitsTab {
  Unreachable,
  Reachable,
}

interface IUnreachableCommitsDialogProps {
  /** The shas of the currently selected commits */
  readonly selectedShas: ReadonlyArray<string>

  /** The shas of the commits showed in the diff */
  readonly shasInDiff: ReadonlyArray<string>

  /** The commits loaded, keyed by their full SHA. */
  readonly commitLookup: Map<string, Commit>

  /** Used to set the selected tab. */
  readonly selectedTab: UnreachableCommitsTab

  /** Called to dismiss the  */
  readonly onDismissed: () => void

  readonly accounts: ReadonlyArray<Account>
}

interface IUnreachableCommitsDialogState {
  /** The currently select tab. */
  readonly selectedTab: UnreachableCommitsTab

  /** The currently selected sha in the list */
  readonly selectedSHAs: ReadonlyArray<string>
}

/** The component for for viewing the unreachable commits in the current diff a repository. */
export class UnreachableCommitsDialog extends React.Component<
  IUnreachableCommitsDialogProps,
  IUnreachableCommitsDialogState
> {
  public constructor(props: IUnreachableCommitsDialogProps) {
    super(props)

    this.state = {
      selectedTab: props.selectedTab,
      selectedSHAs: [],
    }
  }

  public componentWillUpdate(nextProps: IUnreachableCommitsDialogProps) {
    const currentSelectedTab = this.props.selectedTab
    const selectedTab = nextProps.selectedTab

    if (currentSelectedTab !== selectedTab) {
      this.setState({ selectedTab })
    }
  }

  private onTabClicked = (selectedTab: UnreachableCommitsTab) => {
    this.setState({ selectedTab })
  }

  private getShasToDisplay = () => {
    const { selectedTab } = this.state
    const { shasInDiff, selectedShas } = this.props
    if (selectedTab === UnreachableCommitsTab.Reachable) {
      return shasInDiff
    }

    return selectedShas.filter(sha => !shasInDiff.includes(sha))
  }

  private onCommitsSelected = (
    commits: ReadonlyArray<Commit>,
    isContiguous: boolean
  ) => {
    this.setState({ selectedSHAs: commits.map(c => c.sha) })
  }

  private renderTabs() {
    return (
      <Tabs
        className="desktop-tabs unreachable-commits-tabs"
        orientation="horizontal"
        selectedKey={this.state.selectedTab}
        onSelectionChange={key => this.onTabClicked(Number(key))}
      >
        <Tabs.List className="tab-bar tabs">
          <Tabs.Tab id={0} className="tab-bar-item">
            <span>不可达</span>
          </Tabs.Tab>
          <Tabs.Tab id={1} className="tab-bar-item">
            <span>可达</span>
          </Tabs.Tab>
        </Tabs.List>
      </Tabs>
    )
  }

  private renderActiveTab() {
    const { commitLookup } = this.props

    return (
      <>
        {this.renderUnreachableCommitsMessage()}
        <div className="unreachable-commit-list">
          <CommitList
            gitHubRepository={null}
            isLocalRepository
            commitLookup={commitLookup}
            commitSHAs={this.getShasToDisplay()}
            selectedSHAs={this.state.selectedSHAs}
            localCommitSHAs={[]}
            onCommitsSelected={this.onCommitsSelected}
            accounts={this.props.accounts}
            isInformationalView
          />
        </div>
      </>
    )
  }

  private renderFooter() {
    return (
      <Modal.Footer className="dialog-footer">
        <ButtonGroup className="button-group">
          <Button variant="primary" className="button-component" type="submit">
            确定
          </Button>
        </ButtonGroup>
      </Modal.Footer>
    )
  }

  private renderUnreachableCommitsMessage = () => {
    return (
      <div className="message">
        {this.state.selectedTab === UnreachableCommitsTab.Unreachable
          ? '从所选的最新提交向前追溯，无法到达以下提交，因此差异视图中不显示它们的更改。'
          : '从所选的最新提交向前追溯，可以到达以下提交，因此差异视图中会显示它们的更改。'}
        <Link
          href="https://github.com/desktop/desktop/blob/development/docs/learn-more/unreachable-commits.md"
          className="link-button-component"
          onClick={openExternalLink}
        >
          了解不可达的提交
        </Link>
      </div>
    )
  }

  public render() {
    return (
      <ModalHost
        onDismissed={this.props.onDismissed}
        onSubmit={this.props.onDismissed}
        className="unreachable-commits"
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                提交可达性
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
                {this.renderTabs()}
                {this.renderActiveTab()}
                {this.renderFooter()}
              </Fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }
}

import { Button, Flex, Form, Tabs, Typography } from 'antd'
import { dialogStyles } from '../lib/antd-theme'
import { ModalHost } from '../window/modal-host'

import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { openExternalLink } from '../lib/open-external-link'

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
        className="tabbed-content desktop-tabs unreachable-commits-tabs"
        size="small"
        activeKey={String(this.state.selectedTab)}
        onChange={key => this.onTabClicked(Number(key))}
        items={[
          { key: '0', label: '不可达' },
          { key: '1', label: '可达' },
        ]}
      />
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
      <Flex className="dialog-footer" style={dialogStyles.footer}>
        <Button type="primary" htmlType="submit">
          确定
        </Button>
      </Flex>
    )
  }

  private renderUnreachableCommitsMessage = () => {
    return (
      <div className="message">
        {this.state.selectedTab === UnreachableCommitsTab.Unreachable
          ? '从所选的最新提交向前追溯，无法到达以下提交，因此差异视图中不显示它们的更改。'
          : '从所选的最新提交向前追溯，可以到达以下提交，因此差异视图中会显示它们的更改。'}
        <Typography.Link
          href="https://github.com/desktop/desktop/blob/development/docs/learn-more/unreachable-commits.md"
          onClick={openExternalLink}
        >
          了解不可达的提交
        </Typography.Link>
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
            <Flex className="dialog-header" style={dialogStyles.header}>
              <Typography.Title
                id={headingId}
                level={4}
                style={dialogStyles.heading}
              >
                提交可达性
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
              {this.renderTabs()}
              {this.renderActiveTab()}
              {this.renderFooter()}
            </Form>
          </>
        )}
      </ModalHost>
    )
  }
}

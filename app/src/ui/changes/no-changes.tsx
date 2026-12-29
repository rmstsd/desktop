import { Button, Flex, Tooltip, Typography } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import { executeMenuItemById } from '../main-process-proxy'
import * as React from 'react'

import { Repository } from '../../models/repository'

import { MenuIDs } from '../../models/menu-ids'
import { IMenu, MenuItem } from '../../models/app-menu'
import memoizeOne from 'memoize-one'
import { getPlatformSpecificNameOrSymbolForModifier } from '../../lib/menu-item'
import { MenuBackedSuggestedAction } from '../suggested-actions'
import { IRepositoryState } from '../../lib/app-state'
import { TipState, IValidBranch } from '../../models/tip'

import { IAheadBehind } from '../../models/branch'
import { IRemote } from '../../models/remote'
import {
  ForcePushBranchState,
  getCurrentBranchForcePushState,
} from '../../lib/rebase'
import { StashedChangesLoadStates } from '../../models/stash-entry'
import { Dispatcher } from '../dispatcher'
import { SuggestedActionGroup } from '../suggested-actions'
import { PreferencesTab } from '../../models/preferences'
import { PopupType } from '../../models/popup'
import { KeyboardShortcut } from '../keyboard-shortcut/keyboard-shortcut'
import { formatNumber } from '../../lib/format-number'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'

function formatMenuItemLabel(text: string) {
  if (__WIN32__ || __LINUX__) {
    // Ampersand has a special meaning on Windows where it denotes
    // the access key (usually rendered as an underline on the following)
    // character. A literal ampersand is escaped by putting another ampersand
    // in front of it (&&). Here we strip single ampersands and unescape
    // double ampersands. Example: "&Push && Pull" becomes "Push & Pull".
    return text.replace(/&?&/g, m => (m.length > 1 ? '&' : ''))
  }

  return text
}

function formatParentMenuLabel(menuItem: IMenuItemInfo) {
  const parentMenusText = menuItem.parentMenuLabels.join(' -> ')
  return formatMenuItemLabel(parentMenusText)
}

interface INoChangesProps {
  readonly dispatcher: Dispatcher

  /**
   * The currently selected repository
   */
  readonly repository: Repository

  /**
   * The top-level application menu item.
   */
  readonly appMenu: IMenu | undefined

  /**
   * An object describing the current state of
   * the selected repository. Used to determine
   * whether to render push, pull, publish, or
   * 'open pr' actions.
   */
  readonly repositoryState: IRepositoryState

  /**
   * Whether or not the user has a configured (explicitly,
   * or automatically) external editor. Used to
   * determine whether or not to render the action for
   * opening the repository in an external editor.
   */
  readonly isExternalEditorAvailable: boolean
}

/**
 * Helper projection interface used to hold
 * computed information about a particular menu item.
 * Used internally in the NoChanges component to
 * trace whether a menu item is enabled, what its
 * keyboard shortcut is and so forth.
 */
interface IMenuItemInfo {
  /**
   * The textual representation of the menu item,
   * this is what's shown in the application menu
   */
  readonly label: string

  /**
   * Any accelerator keys (i.e. keyboard shortcut)
   * for the menu item. A menu item which can be
   * triggered using Command+Shift+K would be
   * represented here as three elements in the
   * array. Used to format and display the keyboard
   * shortcut for activating an action.
   */
  readonly acceleratorKeys: ReadonlyArray<string>

  /**
   * An ordered list of the labels for parent menus
   * of a particular menu item. Used to provide
   * a textual representation of where to locate
   * a particular action in the menu system.
   */
  readonly parentMenuLabels: ReadonlyArray<string>

  /**
   * Whether or not the menu item is currently
   * enabled.
   */
  readonly enabled: boolean
}

interface INoChangesState {
  /**
   * Whether or not to enable the slide in and
   * slide out transitions for the remote actions.
   *
   * Disabled initially and enabled 500ms after
   * component mounting in order to provide instant
   * loading of the remote action when the view is
   * initially appearing.
   */
  readonly enableTransitions: boolean
}

function getItemAcceleratorKeys(item: MenuItem) {
  if (item.type === 'separator' || item.type === 'submenuItem') {
    return []
  }

  if (item.accelerator === null) {
    return []
  }

  return item.accelerator
    .split('+')
    .map(getPlatformSpecificNameOrSymbolForModifier)
}

function buildMenuItemInfoMap(
  menu: IMenu,
  map = new Map<string, IMenuItemInfo>(),
  parent?: IMenuItemInfo
): ReadonlyMap<string, IMenuItemInfo> {
  for (const item of menu.items) {
    if (item.type === 'separator') {
      continue
    }

    const infoItem: IMenuItemInfo = {
      label: item.label as string,
      acceleratorKeys: getItemAcceleratorKeys(item),
      parentMenuLabels:
        parent === undefined ? [] : [parent.label, ...parent.parentMenuLabels],
      enabled: item.enabled,
    }

    map.set(item.id, infoItem)

    if (item.type === 'submenuItem') {
      buildMenuItemInfoMap(item.menu, map, infoItem)
    }
  }

  return map
}

/** The component to display when there are no local changes. */
export class NoChanges extends React.Component<
  INoChangesProps,
  INoChangesState
> {
  private getMenuInfoMap = memoizeOne((menu: IMenu | undefined) =>
    menu === undefined
      ? new Map<string, IMenuItemInfo>()
      : buildMenuItemInfoMap(menu)
  )

  /**
   * ID for the timer that's activated when the component
   * mounts. See componentDidMount/componentWillUnmount.
   */
  private transitionTimer: number | null = null

  public constructor(props: INoChangesProps) {
    super(props)
    this.state = {
      enableTransitions: false,
    }
  }

  private getMenuItemInfo(menuItemId: MenuIDs): IMenuItemInfo | undefined {
    return this.getMenuInfoMap(this.props.appMenu).get(menuItemId)
  }

  private renderDiscoverabilityElements(menuItem: IMenuItemInfo) {
    const parentMenusText = formatParentMenuLabel(menuItem)

    return (
      <>
        可使用“{parentMenusText}”菜单或快捷键{' '}
        {this.renderDiscoverabilityKeyboardShortcut(menuItem)}
      </>
    )
  }

  private renderDiscoverabilityKeyboardShortcut(menuItemInfo: IMenuItemInfo) {
    return (
      <KeyboardShortcut
        darwinKeys={menuItemInfo.acceleratorKeys}
        keys={menuItemInfo.acceleratorKeys}
      />
    )
  }

  private renderShortcut(
    itemId: MenuIDs,
    icon: React.JSX.Element,
    onClick: () => void
  ) {
    const item = this.getMenuItemInfo(itemId)
    if (!item) {
      return null
    }

    return (
      <Tooltip
        title={formatParentMenuLabel(item)}
        placement="left"
        mouseEnterDelay={0.5}
      >
        <Button
          type="text"
          block={true}
          disabled={!item.enabled}
          icon={icon}
          onClick={() => {
            onClick()
            executeMenuItemById(itemId)
          }}
          style={{
            height: 'auto',
            minHeight: token.controlHeightLG,
            justifyContent: 'flex-start',
            padding: token.paddingXS,
            gap: token.marginSM,
            flexWrap: 'wrap',
            whiteSpace: 'normal',
          }}
        >
          {formatMenuItemLabel(item.label)}
          <span style={{ marginLeft: 'auto', color: token.colorTextSecondary }}>
            {this.renderDiscoverabilityKeyboardShortcut(item)}
          </span>
        </Button>
      </Tooltip>
    )
  }

  private renderShowInFileManager() {
    return this.renderShortcut(
      'open-working-directory',
      <Octicon symbol={octicons.fileDirectory} />,
      this.onShowInFileManagerClicked
    )
  }

  private onShowInFileManagerClicked = () =>
    this.props.dispatcher.incrementMetric('suggestedStepOpenWorkingDirectory')

  private renderViewOnGitHub() {
    const isGitHub = this.props.repository.gitHubRepository !== null

    if (!isGitHub) {
      return null
    }

    return this.renderShortcut(
      'view-repository-on-github',
      <Octicon symbol={octicons.markGithub} />,
      this.onViewOnGitHubClicked
    )
  }

  private onViewOnGitHubClicked = () =>
    this.props.dispatcher.incrementMetric('suggestedStepViewOnGitHub')

  private openIntegrationPreferences = () => {
    this.props.dispatcher.showPopup({
      type: PopupType.Preferences,
      initialSelectedTab: PreferencesTab.Integrations,
    })
  }

  private renderOpenInExternalEditor() {
    if (!this.props.isExternalEditorAvailable) {
      return null
    }

    return this.renderShortcut(
      'open-external-editor',
      <Octicon symbol={octicons.code} />,
      this.onOpenInExternalEditorClicked
    )
  }

  private onOpenInExternalEditorClicked = () =>
    this.props.dispatcher.incrementMetric('suggestedStepOpenInExternalEditor')

  private renderRemoteAction() {
    const { remote, aheadBehind, branchesState, tagsToPush } =
      this.props.repositoryState
    const { tip } = branchesState

    if (tip.kind !== TipState.Valid) {
      return null
    }

    if (remote === null) {
      return this.renderPublishRepositoryAction()
    }

    // Branch not published
    if (aheadBehind === null) {
      return this.renderPublishBranchAction(tip)
    }

    const isForcePush =
      getCurrentBranchForcePushState(branchesState, aheadBehind) ===
      ForcePushBranchState.Recommended
    if (isForcePush) {
      // do not render an action currently after the rebase has completed, as
      // the default behaviour is currently to pull in changes from the tracking
      // branch which will could potentially lead to a more confusing history
      return null
    }

    if (aheadBehind.behind > 0) {
      return this.renderPullBranchAction(tip, remote, aheadBehind)
    }

    if (
      aheadBehind.ahead > 0 ||
      (tagsToPush !== null && tagsToPush.length > 0)
    ) {
      return this.renderPushBranchAction(tip, remote, aheadBehind, tagsToPush)
    }

    return null
  }

  private renderViewStashAction() {
    const { changesState, branchesState } = this.props.repositoryState

    const { tip } = branchesState
    if (tip.kind !== TipState.Valid) {
      return null
    }

    const { stashEntry } = changesState
    if (stashEntry === null) {
      return null
    }

    if (stashEntry.files.kind !== StashedChangesLoadStates.Loaded) {
      return null
    }

    const numChanges = stashEntry.files.files.length
    const description = `你贮藏了 ${formatNumber(
      numChanges
    )} 项尚未提交的更改。`
    const discoverabilityContent = '也可以在左侧“更改”选项卡底部查看贮藏。'
    const itemId: MenuIDs = 'toggle-stashed-changes'
    const menuItem = this.getMenuItemInfo(itemId)
    if (menuItem === undefined) {
      log.error(`Could not find matching menu item for ${itemId}`)
      return null
    }

    return (
      <MenuBackedSuggestedAction
        key="view-stash-action"
        title="查看已贮藏的更改"
        menuItemId={itemId}
        description={description}
        discoverabilityContent={discoverabilityContent}
        buttonText="查看贮藏"
        type="primary"
        disabled={menuItem !== null && !menuItem.enabled}
        onClick={this.onViewStashClicked}
      />
    )
  }

  private onViewStashClicked = () =>
    this.props.dispatcher.incrementMetric('suggestedStepViewStash')

  private renderPublishRepositoryAction() {
    // This is a bit confusing, there's no dedicated
    // publish menu item, the 'Push' menu item will initiate
    // a publish if the repository doesn't have a remote. We'll
    // use it here for the keyboard shortcut only.
    const itemId: MenuIDs = 'push'
    const menuItem = this.getMenuItemInfo(itemId)

    if (menuItem === undefined) {
      log.error(`Could not find matching menu item for ${itemId}`)
      return null
    }

    const discoverabilityContent = (
      <>
        也可以在工具栏中发布本地仓库，或按{' '}
        {this.renderDiscoverabilityKeyboardShortcut(menuItem)}
      </>
    )

    return (
      <MenuBackedSuggestedAction
        key="publish-repository-action"
        title="将仓库发布到 GitHub"
        description="仓库目前只保存在本机。发布后，即可邀请他人协作。"
        discoverabilityContent={discoverabilityContent}
        buttonText="发布仓库"
        menuItemId={itemId}
        type="primary"
        disabled={!menuItem.enabled}
        onClick={this.onPublishRepositoryClicked}
      />
    )
  }

  private onPublishRepositoryClicked = () =>
    this.props.dispatcher.incrementMetric('suggestedStepPublishRepository')

  private renderPublishBranchAction(tip: IValidBranch) {
    // This is a bit confusing, there's no dedicated
    // publish branch menu item, the 'Push' menu item will initiate
    // a publish if the branch doesn't have a remote tracking branch.
    // We'll use it here for the keyboard shortcut only.
    const itemId: MenuIDs = 'push'
    const menuItem = this.getMenuItemInfo(itemId)

    if (menuItem === undefined) {
      log.error(`Could not find matching menu item for ${itemId}`)
      return null
    }

    const isGitHub = this.props.repository.gitHubRepository !== null

    const description = (
      <>
        当前分支{' '}
        <Typography.Text code={true}>{tip.branch.name}</Typography.Text>{' '}
        尚未发布到
        {isGitHub ? ' GitHub' : '远程仓库'}
        。发布后，你可以与他人共享此分支并协作 。
      </>
    )

    const discoverabilityContent = (
      <>
        也可以在工具栏中发布分支，或按{' '}
        {this.renderDiscoverabilityKeyboardShortcut(menuItem)}
      </>
    )

    return (
      <MenuBackedSuggestedAction
        key="publish-branch-action"
        title="发布当前分支"
        menuItemId={itemId}
        description={description}
        discoverabilityContent={discoverabilityContent}
        buttonText="发布分支"
        type="primary"
        disabled={!menuItem.enabled}
        onClick={this.onPublishBranchClicked}
      />
    )
  }

  private onPublishBranchClicked = () =>
    this.props.dispatcher.incrementMetric('suggestedStepPublishBranch')

  private renderPullBranchAction(
    tip: IValidBranch,
    remote: IRemote,
    aheadBehind: IAheadBehind
  ) {
    const itemId: MenuIDs = 'pull'
    const menuItem = this.getMenuItemInfo(itemId)

    if (menuItem === undefined) {
      log.error(`Could not find matching menu item for ${itemId}`)
      return null
    }

    const isGitHub = this.props.repository.gitHubRepository !== null

    const description = (
      <>
        你还没有将{isGitHub ? ' GitHub ' : '远程仓库'}上的最新提交拉取到当前分支{' '}
        <Typography.Text code={true}>{tip.branch.name}</Typography.Text>。
      </>
    )

    const discoverabilityContent = (
      <>
        有远程更改时，可以在工具栏中拉取，或按{' '}
        {this.renderDiscoverabilityKeyboardShortcut(menuItem)}
      </>
    )

    const title = `从 ${remote.name} 拉取 ${formatNumber(
      aheadBehind.behind
    )} 个提交`

    const buttonText = `从 ${remote.name} 拉取`

    return (
      <MenuBackedSuggestedAction
        key="pull-branch-action"
        title={title}
        menuItemId={itemId}
        description={description}
        discoverabilityContent={discoverabilityContent}
        buttonText={buttonText}
        type="primary"
        disabled={!menuItem.enabled}
      />
    )
  }

  private renderPushBranchAction(
    tip: IValidBranch,
    remote: IRemote,
    aheadBehind: IAheadBehind,
    tagsToPush: ReadonlyArray<string> | null
  ) {
    const itemId: MenuIDs = 'push'
    const menuItem = this.getMenuItemInfo(itemId)

    if (menuItem === undefined) {
      log.error(`Could not find matching menu item for ${itemId}`)
      return null
    }

    const isGitHub = this.props.repository.gitHubRepository !== null

    const itemsToPushTypes = []
    const itemsToPushDescriptions = []

    if (aheadBehind.ahead > 0) {
      itemsToPushTypes.push('提交')
      itemsToPushDescriptions.push(
        `${formatNumber(aheadBehind.ahead)} 个本地提交`
      )
    }

    if (tagsToPush !== null && tagsToPush.length > 0) {
      itemsToPushTypes.push('标签')
      itemsToPushDescriptions.push(`${formatNumber(tagsToPush.length)} 个标签`)
    }

    const description = `有 ${itemsToPushDescriptions.join('和 ')}尚未推送到${
      isGitHub ? ' GitHub' : '远程仓库'
    }。`

    const discoverabilityContent = (
      <>
        有待推送的更改时，可以在工具栏中推送，或按{' '}
        {this.renderDiscoverabilityKeyboardShortcut(menuItem)}
      </>
    )

    const title = `将${itemsToPushTypes.join('和')}推送到 ${remote.name}`

    const buttonText = `推送到 ${remote.name}`

    return (
      <MenuBackedSuggestedAction
        key="push-branch-action"
        title={title}
        menuItemId={itemId}
        description={description}
        discoverabilityContent={discoverabilityContent}
        buttonText={buttonText}
        type="primary"
        disabled={!menuItem.enabled}
      />
    )
  }

  private renderActions() {
    return (
      <>
        <SuggestedActionGroup
          type="primary"
          transitions="replace"
          enableTransitions={this.state.enableTransitions}
        >
          {this.renderViewStashAction() || this.renderRemoteAction()}
        </SuggestedActionGroup>
        <Flex
          className="clean-worktree-actions"
          vertical={true}
          gap={token.marginXXS}
          style={{ marginTop: token.margin }}
        >
          <Flex
            className="clean-worktree-actions-header"
            align="center"
            justify="space-between"
            style={{ paddingInline: token.paddingXS }}
          >
            <Typography.Text type="secondary" strong={true}>
              常用操作
            </Typography.Text>
            {this.props.isExternalEditorAvailable &&
              this.getMenuItemInfo('preferences') && (
                <Button
                  type="link"
                  size="small"
                  onClick={this.openIntegrationPreferences}
                >
                  选择编辑器
                </Button>
              )}
          </Flex>
          {this.renderOpenInExternalEditor()}
          {this.renderShowInFileManager()}
          {this.renderViewOnGitHub()}
        </Flex>
      </>
    )
  }

  public componentDidMount() {
    this.transitionTimer = window.setTimeout(() => {
      this.setState({ enableTransitions: true })
      this.transitionTimer = null
    }, 500)
  }

  public componentWillUnmount() {
    if (this.transitionTimer !== null) {
      clearTimeout(this.transitionTimer)
    }
  }

  public render() {
    return (
      <Flex
        className="clean-worktree-panel"
        vertical={true}
        align="center"
        flex={1}
        style={{ minWidth: 0, overflow: 'auto', padding: token.paddingLG }}
      >
        <div
          className="clean-worktree-content"
          style={{ width: '100%', maxWidth: '44em', marginBlock: 'auto' }}
        >
          <Flex
            className="clean-worktree-summary"
            vertical={true}
            align="center"
            gap={token.marginXS}
            style={{ textAlign: 'center', marginBottom: token.marginLG }}
          >
            <CleanWorktreeGraphic />
            <Typography.Title level={3} style={{ margin: 0 }}>
              没有本地更改
            </Typography.Title>
            <Typography.Text type="secondary">
              编辑仓库中的文件后，你可以在这里查看和提交更改。
            </Typography.Text>
          </Flex>
          {this.renderActions()}
        </div>
      </Flex>
    )
  }
}

function CleanWorktreeGraphic() {
  return (
    <svg
      viewBox="0 0 240 96"
      width="100%"
      style={{ maxWidth: '18em' }}
      fill="none"
    >
      <g
        strokeWidth="2.5"
        strokeLinecap="round"
        stroke={token.colorPrimaryBorder}
      >
        <path d="M12 52h216" />
        <path d="M46 52c21 0 21-29 42-29h32" />
        <path d="M120 80h30c22 0 20-28 44-28" />
        <g fill={token.colorBgContainer}>
          <circle cx="46" cy="52" r="5" />
          <circle cx="86" cy="23" r="5" />
          <circle cx="151" cy="80" r="5" />
          <circle cx="194" cy="52" r="5" />
        </g>
      </g>
      <circle cx="120" cy="52" r="41" fill={token.colorSuccessBg} />
      <circle
        cx="120"
        cy="52"
        r="30"
        fill={token.colorBgContainer}
        stroke={token.colorSuccessBorder}
      />
      <path
        d="m107 52 9 9 17-19"
        stroke={token.colorSuccess}
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

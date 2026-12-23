import { Surface } from '@heroui/react/surface'
import { Button } from '@heroui/react/button'
import {
  positionFoldout,
  dismissFoldout,
  foldoutFocusOptions,
} from '../window/foldout'
import { FocusTrap } from 'focus-trap-react'
import classNames from 'classnames'
import { Octicon } from '../octicons'
import { Tooltip } from '@heroui/react/tooltip'
import { controlAttributes } from '../lib/aria-types'
import * as React from 'react'
import * as Path from 'path'
import { Dispatcher } from '../dispatcher'
import * as octicons from '../octicons/octicons.generated'
import { Repository } from '../../models/repository'
import { DropdownState } from '../window/foldout'
import { FoldoutType, IConstrainedValue } from '../../lib/app-state'
import { clamp } from '../../lib/clamp'
import { WorktreeEntry } from '../../models/worktree'
import { WorktreeList } from '../worktrees/worktree-list'
import { showContextualMenu, IMenuItem } from '../../lib/menu-item'
import { generateWorktreeContextMenuItems } from '../worktrees/worktree-list-item-context-menu'
import { PopupType } from '../../models/popup'
import { Resizable } from '../resizable'

interface IWorktreeDropdownProps {
  readonly dispatcher: Dispatcher
  readonly repository: Repository
  readonly worktrees: ReadonlyArray<WorktreeEntry>
  readonly isOpen: boolean
  readonly onDropDownStateChanged: (state: DropdownState) => void
  readonly enableFocusTrap: boolean
  readonly worktreeDropdownWidth: IConstrainedValue
  readonly disabled?: boolean
}

interface IWorktreeDropdownState {
  readonly filterText: string
}

export class WorktreeDropdown extends React.Component<
  IWorktreeDropdownProps,
  IWorktreeDropdownState
> {
  public constructor(props: IWorktreeDropdownProps) {
    super(props)
    this.state = {
      filterText: '',
    }
  }

  private onWorktreeClick = async (worktree: WorktreeEntry) => {
    if (this.props.disabled) {
      return
    }
    const { dispatcher, repository } = this.props

    dispatcher.closeFoldout(FoldoutType.Worktree)

    if (worktree.isPrunable) {
      dispatcher.requestDeleteWorktree(repository, worktree.path)
      return
    }

    await dispatcher.switchWorktree(repository, worktree)
  }

  private onWorktreeContextMenu = (
    worktree: WorktreeEntry,
    event: React.MouseEvent<HTMLDivElement>
  ) => {
    event.preventDefault()

    const items = generateWorktreeContextMenuItems({
      path: worktree.path,
      isMainWorktree: worktree.type === 'main',
      isLocked: worktree.isLocked,
      onRenameWorktree: this.onRenameWorktree,
      onRemoveWorktree: this.onRemoveWorktree,
    })

    showContextualMenu(items)
  }

  private onRenameWorktree = (path: string) => {
    this.props.dispatcher.closeFoldout(FoldoutType.Worktree)
    this.props.dispatcher.showPopup({
      type: PopupType.RenameWorktree,
      repository: this.props.repository,
      worktreePath: path,
    })
  }

  private onRemoveWorktree = (path: string) => {
    this.props.dispatcher.closeFoldout(FoldoutType.Worktree)
    this.props.dispatcher.requestDeleteWorktree(this.props.repository, path)
  }

  private onCreateNewWorktree = () => {
    this.props.dispatcher.closeFoldout(FoldoutType.Worktree)
    this.props.dispatcher.showPopup({
      type: PopupType.AddWorktree,
      repository: this.props.repository,
    })
  }

  private onContextMenu = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault()
    if (this.props.disabled) {
      return
    }

    const currentWorktree = this.getCurrentWorktree()
    if (currentWorktree === null) {
      return
    }

    const isMain = currentWorktree.type === 'main'

    const items = generateWorktreeContextMenuItems({
      path: currentWorktree.path,
      isMainWorktree: isMain,
      isLocked: currentWorktree.isLocked,
      onRemoveWorktree: isMain ? undefined : this.onRemoveWorktree,
    })

    const newWorktreeItem: IMenuItem = {
      label: '新建工作树',
      action: this.onCreateNewWorktree,
    }

    showContextualMenu([newWorktreeItem, { type: 'separator' }, ...items])
  }

  private onFilterTextChanged = (text: string) => {
    this.setState({ filterText: text })
  }

  private renderWorktreeFoldout = (): React.JSX.Element | null => {
    if (this.props.disabled) {
      return null
    }
    const { worktrees } = this.props

    return (
      <WorktreeList
        worktrees={worktrees}
        currentWorktree={this.getCurrentWorktree()}
        onWorktreeClick={this.onWorktreeClick}
        filterText={this.state.filterText}
        onFilterTextChanged={this.onFilterTextChanged}
        canCreateNewWorktree={true}
        onCreateNewWorktree={this.onCreateNewWorktree}
        onWorktreeContextMenu={this.onWorktreeContextMenu}
      />
    )
  }

  private getCurrentWorktree(): WorktreeEntry | null {
    const repoPath = this.props.repository.path
    return this.props.worktrees.find(wt => wt.path === repoPath) ?? null
  }

  private onResize = (width: number) => {
    this.props.dispatcher.setWorktreeDropdownWidth(width)
  }

  private onReset = () => {
    this.props.dispatcher.resetWorktreeDropdownWidth()
  }

  public render() {
    const { isOpen, enableFocusTrap } = this.props
    const currentWorktree = this.getCurrentWorktree()
    const title = currentWorktree
      ? Path.basename(currentWorktree.path)
      : this.props.repository.name
    const description = '当前工作树'

    const toolbarDropdown = (
      <div
        className={classNames(
          'toolbar-dropdown foldout-style worktree-button',
          isOpen ? 'open' : 'closed'
        )}
      >
        {isOpen && (
          <FocusTrap
            active={enableFocusTrap}
            focusTrapOptions={foldoutFocusOptions}
          >
            <div id="foldout-container" ref={positionFoldout}>
              <div
                className="overlay"
                tabIndex={-1}
                onClick={() => this.props.onDropDownStateChanged('closed')}
              />
              <Surface
                className="foldout"
                style={{
                  width: Math.min(
                    window.innerWidth,
                    Math.max(365, clamp(this.props.worktreeDropdownWidth))
                  ),
                }}
                tabIndex={-1}
                onKeyDown={event =>
                  dismissFoldout(event, () =>
                    this.props.onDropDownStateChanged('closed')
                  )
                }
              >
                {this.renderWorktreeFoldout()}
              </Surface>
            </div>
          </FocusTrap>
        )}
        <div className="toolbar-button">
          <Tooltip delay={400} isDisabled={isOpen}>
            <Button
              variant="ghost"
              isDisabled={this.props.disabled}
              onContextMenu={this.onContextMenu}
              onPress={() =>
                this.props.onDropDownStateChanged(isOpen ? 'closed' : 'open')
              }
              {...controlAttributes({ expanded: isOpen })}
            >
              <Octicon symbol={octicons.fileDirectory} className="icon" />
              <div className="text">
                {description && (
                  <div className="description">{description}</div>
                )}
                <div className="title">{title}</div>
              </div>
              <Octicon
                className="dropdownArrow"
                symbol={isOpen ? octicons.triangleUp : octicons.triangleDown}
              />
            </Button>
            <Tooltip.Content placement="bottom">
              {isOpen ? undefined : `当前工作树为 ${title}`}
            </Tooltip.Content>
          </Tooltip>
        </div>
      </div>
    )

    return (
      <Resizable
        width={this.props.worktreeDropdownWidth.value}
        onReset={this.onReset}
        onResize={this.onResize}
        maximumWidth={this.props.worktreeDropdownWidth.max}
        minimumWidth={this.props.worktreeDropdownWidth.min}
        description="当前工作树下拉按钮"
      >
        {toolbarDropdown}
      </Resizable>
    )
  }
}

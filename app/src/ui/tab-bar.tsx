import { Tabs } from '@heroui/react/tabs'
import * as React from 'react'
import { dragAndDropManager } from '../lib/drag-and-drop-manager'
import { TabBarItem } from './tab-bar-item'
import { TabBarType } from './tab-bar-type'
export { TabBarType } from './tab-bar-type'

/** Time to wait for drag element hover before switching tabs */
const dragTabSwitchWaitTime = 500

interface ITabBarProps {
  readonly children?: React.ReactNode

  /** The currently selected tab. */
  readonly selectedIndex: number

  /** A function which is called when a tab is clicked on. */
  readonly onTabClicked: (index: number) => void

  /** The type of TabBar controlling its style */
  readonly type?: TabBarType

  /** Navigate via drag over */
  readonly allowDragOverSwitching?: boolean
}

/**
 * The tab bar component.
 *
 * Set `children` to an array of React.JSX.Elements to represent the tab bar items.
 */
export class TabBar extends React.Component<ITabBarProps, {}> {
  private mouseOverTimeoutId: number | null = null

  public componentWillUnmount() {
    this.onMouseLeave()
  }

  public render() {
    const { type, selectedIndex, children, onTabClicked } = this.props
    const vertical = type === TabBarType.Vertical
    const segmented = type === TabBarType.Switch
    const mode = vertical ? 'vertical' : segmented ? 'switch' : 'tabs'

    return (
      <Tabs
        className="desktop-tabs"
        orientation={vertical ? 'vertical' : 'horizontal'}
        selectedKey={selectedIndex}
        onSelectionChange={key => onTabClicked(Number(key))}
      >
        <Tabs.List className={`tab-bar ${mode}`}>
          {React.Children.toArray(children).map((child, index) => (
            <TabBarItem
              key={index}
              index={index}
              selected={index === selectedIndex}
              separator={segmented && index > 0}
              onMouseEnter={this.onMouseEnter}
              onMouseLeave={this.onMouseLeave}
            >
              {child}
            </TabBarItem>
          ))}
        </Tabs.List>
      </Tabs>
    )
  }

  /**
   * If something is being dragged, this allows for tab selection by hovering
   * over a tab for a few seconds (dragTabSwitchWaitTime)
   */
  private onMouseEnter = (index: number) => {
    if (
      index === this.props.selectedIndex ||
      !dragAndDropManager.isDragInProgress ||
      this.props.allowDragOverSwitching === undefined ||
      !this.props.allowDragOverSwitching
    ) {
      return
    }

    this.onMouseLeave()
    this.mouseOverTimeoutId = window.setTimeout(() => {
      this.props.onTabClicked(index)
    }, dragTabSwitchWaitTime)
  }

  private onMouseLeave = () => {
    if (this.mouseOverTimeoutId !== null) {
      window.clearTimeout(this.mouseOverTimeoutId)
      this.mouseOverTimeoutId = null
    }
  }
}

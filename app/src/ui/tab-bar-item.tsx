import { Tabs } from '@heroui/react/tabs'
import * as React from 'react'
import classNames from 'classnames'

interface ITabBarItemProps {
  readonly children?: React.ReactNode
  readonly index: number
  readonly selected: boolean
  readonly separator: boolean
  readonly onMouseEnter: (index: number) => void
  readonly onMouseLeave: () => void
}

export function TabBarItem({
  children,
  index,
  selected,
  separator,
  onMouseEnter,
  onMouseLeave,
}: ITabBarItemProps) {
  return (
    <Tabs.Tab
      id={index}
      className={classNames('tab-bar-item', { selected })}
      onMouseEnter={() => onMouseEnter(index)}
      onMouseLeave={onMouseLeave}
    >
      {separator && <Tabs.Separator className="tab-bar-separator" />}
      {children}
    </Tabs.Tab>
  )
}

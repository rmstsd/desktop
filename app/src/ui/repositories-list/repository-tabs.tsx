import * as React from 'react'
import {
  type CollisionDetection,
  DndContext,
  type UniqueIdentifier,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  restrictToFirstScrollableAncestor,
  restrictToHorizontalAxis,
} from '@dnd-kit/modifiers'
import {
  arrayMove,
  horizontalListSortingStrategy,
  SortableContext,
  useSortable,
} from '@dnd-kit/sortable'
import { Button, Flex, Popover } from 'antd'
import classNames from 'classnames'

import { formatPath } from '../../lib/path'
import { getStringArray, setStringArray } from '../../lib/local-storage'
import { ILocalRepositoryState, Repository } from '../../models/repository'

import { friendlyAcceleratorText } from '../app-menu/menu-list-item'
import { desktopToken as token } from '../lib/antd-theme'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'

import type { Repositoryish } from './group-repositories'
import { RepositoryTabSensor } from './repository-tab-sensor'
import type { AddRepositoryAction } from './add-repository-menu'

interface IRepositoryTabsProps {
  readonly repositories: ReadonlyArray<Repositoryish>
  readonly selectedRepository: Repositoryish | null
  readonly localRepositoryStateLookup: ReadonlyMap<
    number,
    ILocalRepositoryState
  >
  readonly onSelect: (repository: Repositoryish) => void
  readonly onContextMenu: (
    repository: Repositoryish,
    event: React.MouseEvent
  ) => void
  readonly onAdd: (action: AddRepositoryAction) => void
}

function scrollTabs(this: HTMLDivElement, event: WheelEvent) {
  if (
    event.ctrlKey ||
    event.shiftKey ||
    event.deltaX !== 0 ||
    this.scrollWidth <= this.clientWidth
  ) {
    return
  }
  event.preventDefault()
  this.scrollLeft += event.deltaY
}

function getTabButtons(strip: HTMLDivElement) {
  return Array.from(
    strip.querySelectorAll<HTMLButtonElement>('.repository-tab-label')
  )
}

/** Include just enough of each path to distinguish repositories with the same name. */
function getTabLabels(repositories: ReadonlyArray<Repositoryish>) {
  const labels = repositories.map(r =>
    r instanceof Repository ? (r.alias ?? r.name) : r.name
  )
  const paths = repositories.map(r => r.path.split(/[\\/]/).slice(0, -1))
  let changed = true
  while (changed) {
    changed = false
    const counts = new Map<string, number>()
    for (const label of labels) {
      counts.set(label, (counts.get(label) ?? 0) + 1)
    }
    labels.forEach((label, index) => {
      if (counts.get(label) === 1) {
        return
      }
      const parent = paths[index].pop()
      if (parent) {
        labels[index] = `${parent}/${label}`
        changed = true
      }
    })
  }
  return labels
}

type RepositoryTabOrder = ReadonlyArray<string>
const orderKey = 'repository-tab-order'
const tabMotion = { duration: 180, easing: token.motionEaseOut }
const returnTransition = `transform ${tabMotion.duration}ms ${tabMotion.easing}`
const tabModifiers = [
  restrictToFirstScrollableAncestor,
  restrictToHorizontalAxis,
]
const tabAccessibility = {
  screenReaderInstructions: {
    draggable: '按住 Ctrl 或 Command 和 Shift，再按左右方向键移动仓库标签。',
  },
  announcements: {
    onDragStart: () => '正在移动仓库标签，按 Esc 取消。',
    onDragOver: () => undefined,
    onDragEnd: () => '已放下仓库标签。',
    onDragCancel: () => '已取消移动仓库标签。',
  },
}

// Compare the positions after insertion. A wide tab's centre may never reach
// the centre of a narrow tab at the end of the strip.
const closestTabPosition: CollisionDetection = ({
  active,
  collisionRect,
  droppableRects,
}) => {
  const origin = droppableRects.get(active.id)
  if (!origin) return []
  let target = active.id
  let distance = Math.abs(collisionRect.left - origin.left)
  for (const [id, rect] of droppableRects) {
    const offset =
      rect.left < origin.left
        ? collisionRect.left - rect.left
        : collisionRect.right - rect.right
    if (Math.abs(offset) < distance) {
      target = id
      distance = Math.abs(offset)
    }
  }
  return [{ id: target }]
}

function tabKey(repository: Repositoryish) {
  // Clones have a temporary id until they are added to the database.
  return repository instanceof Repository
    ? String(repository.id)
    : `clone:${repository.path}`
}

/** Match the latest repository objects with the saved positions in one pass. */
function orderTabs(
  repositories: ReadonlyArray<Repositoryish>,
  order: RepositoryTabOrder
) {
  if (!order.length) return repositories
  const positions = new Map(order.map((key, index) => [key, index]))
  const existing: Repositoryish[] = []
  const added: Repositoryish[] = []
  for (const repo of repositories) {
    const position =
      positions.get(tabKey(repo)) ?? positions.get(`clone:${repo.path}`)
    if (position === undefined || existing[position]) {
      added.push(repo)
    } else {
      existing[position] = repo
    }
  }
  return existing.filter(Boolean).concat(added)
}

interface IRepositoryTabProps {
  readonly repository: Repositoryish
  readonly label: string
  readonly changes: number
  readonly selected: boolean
  readonly tabIndex: number
  readonly onSelect: IRepositoryTabsProps['onSelect']
  readonly onContextMenu: IRepositoryTabsProps['onContextMenu']
}

const RepositoryTab = React.memo(function RepositoryTab({
  repository,
  label,
  changes,
  selected,
  tabIndex,
  onSelect,
  onContextMenu,
}: IRepositoryTabProps) {
  const {
    setNodeRef,
    listeners,
    isDragging: dragging,
    transform,
    transition,
  } = useSortable({
    id: repository.id,
    transition: tabMotion,
  })

  const motion = {
    transform: transform?.x ? `translateX(${transform.x}px)` : undefined,
    // 拖动项紧跟指针，未跨过其他标签时松手也要平滑归位。
    transition: dragging ? 'none' : transition ?? returnTransition,
  }

  const button = (
    <Button
      ref={setNodeRef}
      onPointerDown={event => {
        if (!(__DARWIN__ && event.ctrlKey)) listeners?.onPointerDown(event)
      }}
      type="text"
      role="tab"
      className={classNames('repository-tab-label', { selected, dragging })}
      style={{
        ...motion,
        paddingInlineStart: token.paddingXS,
        paddingInlineEnd: token.paddingSM,
        // 拖动时用等高的内边距替代底边，保持文字位置不变。
        borderWidth: dragging ? 0 : `0 0 ${token.lineWidthBold}px`,
        paddingBlock: dragging ? `0 ${token.lineWidthBold}px` : undefined,
        borderBottomColor:
          selected && !dragging ? token.colorPrimary : 'transparent',
      }}
      tabIndex={tabIndex}
      data-repository-id={repository.id}
      title={dragging ? undefined : formatPath(repository.path)}
      onClick={() => {
        if (!selected) onSelect(repository)
      }}
      onContextMenu={event => {
        event.preventDefault()
        if (!dragging) onContextMenu(repository, event)
      }}
    >
      <span className="repository-tab-name">{label}</span>
      {changes > 0 && <span className="repository-tab-modified" />}
    </Button>
  )

  return (
    <>
      {button}
      <div
        className="repository-tab-divider"
        style={{
          ...motion,
          width: token.lineWidth,
          height: '1em',
          alignSelf: 'center',
          visibility: dragging ? 'hidden' : undefined,
          backgroundColor: token.colorBorder,
          zIndex: 1,
          pointerEvents: 'none',
        }}
      />
    </>
  )
})

const addRepositoryActions = [
  {
    action: 'clone',
    label: '克隆仓库',
    icon: octicons.repoClone,
    accelerator: 'CmdOrCtrl+Shift+O',
  },
  {
    action: 'create',
    label: '新建仓库',
    icon: octicons.plusCircle,
    accelerator: 'CmdOrCtrl+N',
  },
  {
    action: 'add',
    label: '添加本地仓库',
    icon: octicons.fileDirectory,
    accelerator: 'CmdOrCtrl+O',
  },
] as const

/** The order belongs to the tab strip, independently of the recent repository list. */
export function RepositoryTabs(props: IRepositoryTabsProps) {
  const scroller = React.useRef<HTMLDivElement>(null)
  const strip = React.useRef<HTMLDivElement>(null)
  const cancelDrag = React.useRef<() => void>(null)
  const suppressClick = React.useRef(false)
  const startScroll = React.useRef(0)
  const pendingMove = React.useRef<{
    to: number
    positions: Map<Element, number>
  } | null>(null)
  const slideAnimations = React.useRef<Animation[]>([])
  const sensors = useSensors(useSensor(RepositoryTabSensor, { cancelDrag }))
  const [order, setOrder] = React.useState<RepositoryTabOrder>(() =>
    getStringArray(orderKey)
  )
  const [addRepositoryPopoverOpen, setAddRepositoryPopoverOpen] =
    React.useState(false)
  const repositories = React.useMemo(
    () => orderTabs(props.repositories, order),
    [props.repositories, order]
  )
  const labels = React.useMemo(() => getTabLabels(repositories), [repositories])
  const selectedIndex = repositories.findIndex(
    r => r.id === props.selectedRepository?.id
  )
  const selectedId = props.selectedRepository?.id
  const selectedLabel = labels[selectedIndex]
  const tabIds = React.useMemo<UniqueIdentifier[]>(
    () => repositories.map(r => r.id),
    [repositories]
  )
  const layout = tabIds.join(',')
  const selectAddAction = (action: AddRepositoryAction) => {
    setAddRepositoryPopoverOpen(false)
    props.onAdd(action)
  }
  const addRepositoryPopover = (
    <Flex className="repository-add-actions" vertical={true}>
      {addRepositoryActions.map(({ action, label, icon, accelerator }) => (
        <Button
          key={action}
          type="text"
          icon={<Octicon symbol={icon} height={token.size} />}
          onClick={() => selectAddAction(action)}
          style={{
            justifyContent: 'flex-start',
            paddingInline: token.paddingXS,
            gap: token.marginXS,
          }}
          styles={{ icon: { display: 'flex', color: token.colorPrimary } }}
        >
          <span>{label}</span>
          <span
            style={{
              marginInlineStart: 'auto',
              paddingInlineStart: token.paddingLG,
              color: token.colorTextTertiary,
              fontWeight: 400,
            }}
          >
            {friendlyAcceleratorText(accelerator)}
          </span>
        </Button>
      ))}
    </Flex>
  )

  React.useLayoutEffect(() => {
    const container = scroller.current
    container.addEventListener('wheel', scrollTabs, { passive: false })
    return () => container.removeEventListener('wheel', scrollTabs)
  }, [])

  // AppStore sends fresh arrays on every status refresh. Only actual changes
  // to the layout invalidate a drag.
  React.useLayoutEffect(() => () => cancelDrag.current?.(), [layout])

  const stopSlides = React.useCallback(() => {
    for (const animation of slideAnimations.current) {
      animation.cancel()
    }
    slideAnimations.current = []
  }, [])

  React.useLayoutEffect(() => {
    const move = pendingMove.current
    if (!move) return
    pendingMove.current = null
    const focused = getTabButtons(strip.current)[move.to]
    focused?.focus({ preventScroll: true })
    focused?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })

    // 排序会清除 dnd-kit 的位移，从松手时的实际位置滑完剩余距离。
    const offsets = Array.from(move.positions, ([tab, left]) => ({
      tab,
      x: left - tab.getBoundingClientRect().left,
    }))
    for (const { tab, x } of offsets) {
      if (Math.abs(x) < 0.5) continue
      const frames = [{ transform: `translateX(${x}px)` }, { transform: 'none' }]
      slideAnimations.current.push(tab.animate(frames, tabMotion))
      const divider = tab.nextElementSibling
      if (divider?.classList.contains('repository-tab-divider')) {
        slideAnimations.current.push(divider.animate(frames, tabMotion))
      }
    }
    return stopSlides
  }, [order, stopSlides])

  React.useLayoutEffect(() => {
    const revealSelected = () => {
      cancelDrag.current?.()
      strip.current.querySelector<HTMLElement>('.selected')?.scrollIntoView?.({
        block: 'nearest',
        inline: 'nearest',
      })
    }
    revealSelected()
    window.addEventListener('resize', revealSelected)
    return () => window.removeEventListener('resize', revealSelected)
  }, [selectedId, selectedLabel])

  const moveTab = (from: number, to: number) => {
    if (from === to) return
    const next = arrayMove(repositories.map(tabKey), from, to)
    const positions = new Map<Element, number>()
    if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      for (const tab of getTabButtons(strip.current)) {
        positions.set(tab, tab.getBoundingClientRect().left)
      }
    }
    pendingMove.current = { to, positions }
    setOrder(next)
    setStringArray(orderKey, next)
  }

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (cancelDrag.current || event.altKey) return
    const tabs = getTabButtons(event.currentTarget)
    const index = tabs.findIndex(tab => tab === event.target)
    if (index === -1) return
    const step =
      event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
    if (event.ctrlKey || event.metaKey) {
      if (!event.shiftKey || !step) return
      event.preventDefault()
      event.stopPropagation()
      if (tabs[index + step]) moveTab(index, index + step)
      return
    }

    if (!step && event.key !== 'Home' && event.key !== 'End') return
    event.preventDefault()
    const next = step
      ? (index + step + tabs.length) % tabs.length
      : event.key === 'Home'
        ? 0
        : tabs.length - 1
    tabs[next].focus()
  }

  return (
    <>
      <DndContext
        accessibility={tabAccessibility}
        sensors={sensors}
        modifiers={tabModifiers}
        collisionDetection={closestTabPosition}
        autoScroll={{
          canScroll: element => element === scroller.current,
          interval: 10,
        }}
        onDragStart={() => {
          suppressClick.current = true
          startScroll.current = scroller.current.scrollLeft
        }}
        onDragCancel={() => {
          if (scroller.current) {
            scroller.current.scrollLeft = startScroll.current
          }
        }}
        onDragEnd={({ active, over }) => {
          if (!over) return
          const from = tabIds.indexOf(active.id)
          const to = tabIds.indexOf(over.id)
          if (from !== -1 && to !== -1) moveTab(from, to)
        }}
      >
        <SortableContext
          items={tabIds}
          strategy={horizontalListSortingStrategy}
          disabled={tabIds.length < 2}
        >
          <div className="repository-tabs-scroller" ref={scroller}>
            <Flex
              className="repository-switcher-tabs"
              role="tablist"
              ref={strip}
              onPointerDownCapture={event => {
                if (event.isPrimary && event.button === 0) {
                  stopSlides()
                  suppressClick.current = false
                }
              }}
              onClickCapture={event => {
                if (suppressClick.current && event.detail > 0) {
                  event.preventDefault()
                  event.stopPropagation()
                  suppressClick.current = false
                }
              }}
              onKeyDown={onKeyDown}
            >
              {repositories.map((repository, index) => (
                <RepositoryTab
                  key={repository.id}
                  repository={repository}
                  label={labels[index]}
                  selected={index === selectedIndex}
                  tabIndex={index === Math.max(0, selectedIndex) ? 0 : -1}
                  changes={
                    props.localRepositoryStateLookup.get(repository.id)
                      ?.changedFilesCount ?? 0
                  }
                  onSelect={props.onSelect}
                  onContextMenu={props.onContextMenu}
                />
              ))}
            </Flex>
          </div>
        </SortableContext>
      </DndContext>
      <Popover
        content={addRepositoryPopover}
        arrow={false}
        align={{ offset: [0, token.marginXS] }}
        styles={{
          root: { filter: 'none' },
          container: {
            padding: token.paddingXXS,
            border: `${token.lineWidth}px solid ${token.colorBorderSecondary}`,
            boxShadow: token.boxShadowSecondary,
          },
        }}
        trigger="click"
        placement="bottomLeft"
        open={addRepositoryPopoverOpen}
        onOpenChange={setAddRepositoryPopoverOpen}
      >
        <Button
          className="repository-add-tab"
          size="small"
          color="default"
          variant="filled"
          style={{
            color: token.colorPrimary,
            marginInline: token.marginXXS,
            borderRadius: token.borderRadiusLG,
          }}
          icon={
            <>
              <Octicon symbol={octicons.plus} />
              <span className="sr-only">添加仓库</span>
            </>
          }
        />
      </Popover>
    </>
  )
}

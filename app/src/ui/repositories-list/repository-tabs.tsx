import * as React from 'react'
import { Button, Flex, Tooltip } from 'antd'
import classNames from 'classnames'

import { getStringArray, setStringArray } from '../../lib/local-storage'
import { ILocalRepositoryState, Repository } from '../../models/repository'

import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'

import type { Repositoryish } from './group-repositories'
import { startRepositoryTabDrag } from './repository-tab-drag'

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
  readonly onAdd: () => void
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
  readonly dragging: boolean
  readonly tabIndex: number
  readonly onSelect: IRepositoryTabsProps['onSelect']
  readonly onContextMenu: IRepositoryTabsProps['onContextMenu']
}

const RepositoryTab = React.memo(function RepositoryTab({
  repository,
  label,
  changes,
  selected,
  dragging,
  tabIndex,
  onSelect,
  onContextMenu,
}: IRepositoryTabProps) {
  return (
    <Button
      type="text"
      role="tab"
      className={classNames('repository-tab-label', { selected, dragging })}
      tabIndex={tabIndex}
      data-repository-id={repository.id}
      title={dragging ? undefined : repository.path}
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
})

/** The order belongs to the tab strip, independently of the recent repository list. */
export function RepositoryTabs(props: IRepositoryTabsProps) {
  const scroller = React.useRef<HTMLDivElement>(null)
  const strip = React.useRef<HTMLDivElement>(null)
  const cancelDrag = React.useRef<() => void>(null)
  const suppressClick = React.useRef(false)
  const focusAfterMove = React.useRef<number | null>(null)
  const [dragging, setDragging] = React.useState<number | null>(null)
  const [order, setOrder] = React.useState<RepositoryTabOrder>(() =>
    getStringArray(orderKey)
  )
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
  const tabIds = repositories.map(r => r.id).join(',')

  React.useLayoutEffect(() => {
    const container = scroller.current
    container.addEventListener('wheel', scrollTabs, { passive: false })
    return () => container.removeEventListener('wheel', scrollTabs)
  }, [])

  // AppStore sends fresh arrays on every status refresh. Only additions,
  // removals or a change in order invalidate a captured layout.
  React.useLayoutEffect(() => () => cancelDrag.current?.(), [tabIds])

  React.useLayoutEffect(() => {
    const focused = focusAfterMove.current
    if (focused !== null) {
      focusAfterMove.current = null
      const tab = strip.current.children[focused] as HTMLElement
      tab?.focus({ preventScroll: true })
      tab?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
    }
  }, [order])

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
    const next = repositories.map(tabKey)
    const [moved] = next.splice(from, 1)
    next.splice(to, 0, moved)
    focusAfterMove.current = to
    setOrder(next)
    setStringArray(orderKey, next)
  }

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (
      event.isPrimary === false ||
      event.button !== 0 ||
      (__DARWIN__ && event.ctrlKey)
    ) {
      return
    }
    suppressClick.current = false
    if (repositories.length < 2) return
    const source = (event.target as Element).closest<HTMLButtonElement>(
      '.repository-tab-label'
    )
    if (!source) return
    cancelDrag.current?.()
    cancelDrag.current = startRepositoryTabDrag(
      event.nativeEvent,
      source,
      scroller.current,
      () => {
        suppressClick.current = true
        setDragging(Number(source.dataset.repositoryId))
      },
      (from, to) => {
        cancelDrag.current = null
        setDragging(null)
        moveTab(from, to)
      }
    )
  }

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (cancelDrag.current || event.altKey) return
    const tabs = event.currentTarget.children
    const index = Array.from(tabs).indexOf(event.target as Element)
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
    const tab = tabs[next] as HTMLElement
    tab.focus()
  }

  return (
    <>
      <div className="repository-tabs-scroller" ref={scroller}>
        <Flex
          className="repository-switcher-tabs"
          role="tablist"
          ref={strip}
          onPointerDown={onPointerDown}
          onClickCapture={event => {
            if (suppressClick.current && event.detail !== 0) {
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
              dragging={repository.id === dragging}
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
      <Tooltip title="添加仓库" placement="bottom">
        <Button
          className="repository-add-tab"
          type="text"
          icon={<Octicon symbol={octicons.plus} />}
          onClick={props.onAdd}
        >
          <span className="sr-only">添加仓库</span>
        </Button>
      </Tooltip>
    </>
  )
}

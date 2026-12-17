import * as React from 'react'
import { ILocalRepositoryState, Repository } from '../../models/repository'
import { Button } from '../lib/button'
import { createObservableRef } from '../lib/observable-ref'
import { Tooltip } from '../lib/tooltip'
import { iconForRepository, Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'
import { TabBar } from '../tab-bar'
import { Repositoryish } from './group-repositories'

interface IRepositoryTabsProps {
  readonly repositories: ReadonlyArray<Repositoryish>
  readonly selectedRepository: Repositoryish | null
  readonly localRepositoryStateLookup: ReadonlyMap<
    number,
    ILocalRepositoryState
  >
  readonly onSelect: (repository: Repositoryish) => void
  readonly onContextMenu: (repository: Repositoryish) => void
  readonly onAdd: () => void
}

function scrollTabs(event: React.WheelEvent<HTMLDivElement>) {
  const strip = event.currentTarget
  if (
    event.ctrlKey ||
    event.shiftKey ||
    event.deltaX !== 0 ||
    strip.scrollWidth <= strip.clientWidth
  ) {
    return
  }
  event.preventDefault()
  strip.scrollLeft += event.deltaY
}

/** Include just enough of each path to distinguish repositories with the same name. */
function getTabLabels(repositories: ReadonlyArray<Repositoryish>) {
  const labels = repositories.map(r =>
    r instanceof Repository ? r.alias ?? r.name : r.name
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

interface IRepositoryTabProps {
  readonly repository: Repositoryish
  readonly label: string
  readonly changes: number
  readonly selected: boolean
  readonly onContextMenu: (repository: Repositoryish) => void
}

const RepositoryTab = React.memo(function RepositoryTab({
  repository,
  label,
  changes,
  selected,
  onContextMenu,
}: IRepositoryTabProps) {
  const target = React.useMemo(() => createObservableRef<HTMLSpanElement>(), [])
  React.useLayoutEffect(() => {
    if (selected) {
      target.current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
    }
  }, [selected, label, target])

  const openMenu = React.useCallback(
    (event: React.MouseEvent) => {
      event.preventDefault()
      onContextMenu(repository)
    },
    [repository, onContextMenu]
  )

  return (
    <span ref={target} className="repository-tab" onContextMenu={openMenu}>
      <Tooltip target={target}>
        <div>{repository.path}</div>
        {changes > 0 && <div>{changes} 个文件有未提交的更改</div>}
      </Tooltip>
      <Octicon symbol={iconForRepository(repository)} />
      <span className="repository-tab-name">{label}</span>
      {changes > 0 && <span className="repository-tab-modified" />}
    </span>
  )
})

/** Show each repository once, in stable order even as recent repositories change. */
export function RepositoryTabs(props: IRepositoryTabsProps) {
  const {
    repositories,
    selectedRepository,
    localRepositoryStateLookup,
    onSelect,
  } = props
  const selectedIndex = repositories.findIndex(
    r => r.id === selectedRepository?.id
  )
  const onTabClicked = React.useCallback(
    (index: number) => {
      if (index !== selectedIndex) {
        onSelect(repositories[index])
      }
    },
    [selectedIndex, repositories, onSelect]
  )

  const labels = React.useMemo(() => getTabLabels(repositories), [repositories])

  return (
    <>
      <div className="repository-tabs" onWheel={scrollTabs}>
        <TabBar selectedIndex={selectedIndex} onTabClicked={onTabClicked}>
          {repositories.map((repository, index) => (
            <RepositoryTab
              key={repository.id}
              repository={repository}
              selected={index === selectedIndex}
              label={labels[index]}
              changes={
                localRepositoryStateLookup.get(repository.id)
                  ?.changedFilesCount ?? 0
              }
              onContextMenu={props.onContextMenu}
            />
          ))}
        </TabBar>
      </div>
      <Button
        className="add-repository-tab"
        type="button"
        onClick={props.onAdd}
        tooltip="添加仓库"
      >
        <Octicon symbol={octicons.plus} />
        <span className="sr-only">添加仓库</span>
      </Button>
    </>
  )
}

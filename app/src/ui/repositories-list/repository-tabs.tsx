import { Button, Flex, Tabs, Tooltip, Typography } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import * as React from 'react'
import { ILocalRepositoryState, Repository } from '../../models/repository'

import { iconForRepository, Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'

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
  const target = React.useRef<HTMLDivElement>(null)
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
    <Flex
      ref={target}
      align="center"
      gap={token.marginXS}
      onContextMenu={openMenu}
      style={{
        height: token.controlHeight,
        maxWidth: 'min(22em, 50vw)',
        paddingInline: token.paddingSM,
        borderRadius: token.borderRadius,
        background: selected ? token.colorBgContainer : undefined,
        boxShadow: selected ? token.boxShadowTertiary : undefined,
        fontWeight: selected ? token.fontWeightStrong : undefined,
        cursor: 'pointer',
      }}
    >
      <Octicon symbol={iconForRepository(repository)} />
      <Typography.Text
        ellipsis={{
          tooltip: {
            title: repository.path,
            placement: 'bottom',
            mouseEnterDelay: 0.4,
          },
        }}
        style={{ minWidth: 0, color: 'inherit', cursor: 'inherit' }}
      >
        {label}
      </Typography.Text>
      {changes > 0 && (
        <span
          style={{
            flex: 'none',
            width: token.sizeXXS + token.lineWidthBold,
            aspectRatio: '1',
            background: token.colorPrimary,
            borderRadius: '50%',
          }}
        />
      )}
    </Flex>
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
  const onTabClicked = (key: string) => {
    const repository = repositories.find(r => String(r.id) === key)
    if (repository && repository.id !== selectedRepository?.id) {
      onSelect(repository)
    }
  }

  const labels = React.useMemo(() => getTabLabels(repositories), [repositories])

  return (
    <>
      <div
        onWheel={scrollTabs}
        style={{ minWidth: 0, overflowX: 'auto', scrollbarWidth: 'none' }}
      >
        <Tabs
          style={{ width: 'max-content' }}
          styles={{
            header: { margin: 0 },
            body: { display: 'none' },
            item: { padding: 0 },
            indicator: { display: 'none' },
          }}
          tabBarGutter={token.marginXXS}
          activeKey={String(selectedRepository?.id)}
          onChange={onTabClicked}
          items={repositories.map((repository, index) => ({
            key: String(repository.id),
            label: (
              <RepositoryTab
                repository={repository}
                selected={index === selectedIndex}
                label={labels[index]}
                changes={
                  localRepositoryStateLookup.get(repository.id)
                    ?.changedFilesCount ?? 0
                }
                onContextMenu={props.onContextMenu}
              />
            ),
          }))}
        />
      </div>
      <Tooltip title="添加仓库" placement="bottom">
        <Button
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

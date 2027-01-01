import * as React from 'react'
import { createPortal } from 'react-dom'
import {
  getContextMenu,
  subscribeToContextMenu,
  type IContextMenu,
  type IMenuItem,
} from '../../lib/menu-item'
import { checkboxFill, chevronRight, Octicon, square } from '../octicons'
import { desktopToken as token } from './antd-theme'
import { onTextFieldContextMenu } from './edit-menu'

const inset = token.paddingXXS
const panelStyle: React.CSSProperties = {
  position: 'fixed',
  width: 'max-content',
  minWidth: 'min(13em, 90vw)',
  maxWidth: `calc(100vw - ${inset * 2}px)`,
  maxHeight: `calc(100vh - ${inset * 2}px)`,
  padding: inset,
  overflowY: 'auto',
  overscrollBehavior: 'contain',
  background: token.colorBgElevated,
  border: `${token.lineWidth}px solid ${token.colorBorderSecondary}`,
  borderRadius: token.borderRadius,
  boxShadow: token.boxShadowSecondary,
  fontFamily: token.fontFamily,
  fontSize: token.fontSize,
  userSelect: 'none',
}

const itemStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: token.marginXS,
  width: '100%',
  height: token.controlHeightSM + token.paddingXXS,
  padding: `0 ${token.paddingXS}px`,
  border: 0,
  borderRadius: token.borderRadiusSM,
  font: 'inherit',
  textAlign: 'left',
  whiteSpace: 'nowrap',
  cursor: 'default',
}

function positionPanel(
  panel: HTMLElement,
  anchor: IContextMenu['anchor'],
  parent?: HTMLElement
) {
  const { width, height } = panel.getBoundingClientRect()
  const maxX = window.innerWidth - width - inset
  const maxY = window.innerHeight - height - inset
  let left = anchor.left
  let top = anchor.bottom
  if (parent) {
    const bounds = parent.getBoundingClientRect()
    left = bounds.right <= maxX ? bounds.right : bounds.left - width
    top = anchor.top - inset - token.lineWidth
  } else {
    if (left > maxX && anchor.right - width >= inset) {
      left = anchor.right - width
    }
    if (top > maxY && anchor.top - height >= inset) top = anchor.top - height
  }
  panel.style.left = `${Math.max(inset, Math.min(left, maxX))}px`
  panel.style.top = `${Math.max(inset, Math.min(top, maxY))}px`
}

function selectable(item: IMenuItem) {
  return item.type !== 'separator' && item.enabled !== false
}

interface ICommandProps {
  readonly item: IMenuItem
  readonly index: number
  readonly selected: boolean
  readonly hasChecks: boolean
  readonly onOpen: (index: number, keyboard: boolean) => void
}

// Moving the pointer only changes the two rows involved in the highlight.
const MenuCommand = React.memo(function MenuCommand({
  item,
  index,
  selected,
  hasChecks,
  onOpen,
}: ICommandProps) {
  const enabled = selectable(item)
  return (
    <button
      type="button"
      role={item.type === 'checkbox' ? 'menuitemcheckbox' : 'menuitem'}
      tabIndex={-1}
      className={selected ? 'context-menu-item active' : 'context-menu-item'}
      disabled={!enabled}
      data-index={index}
      onClick={() => onOpen(index, false)}
      style={{
        ...itemStyle,
        color: !enabled
          ? token.colorTextDisabled
          : selected
            ? token.colorPrimary
            : token.colorText,
        background: selected ? token.colorPrimaryBg : 'transparent',
      }}
    >
      {item.icon}
      {hasChecks && (
        <span
          className="context-menu-check"
          style={{
            display: 'flex',
            width: token.size,
            flex: 'none',
            color: !enabled
              ? token.colorTextDisabled
              : item.checked
                ? token.colorPrimary
                : token.colorTextTertiary,
          }}
        >
          {item.type === 'checkbox' && (
            <Octicon
              symbol={item.checked ? checkboxFill : square}
              height={token.size}
            />
          )}
        </span>
      )}
      <span
        className="context-menu-label"
        style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis' }}
      >
        {item.label}
      </span>
      {item.shortcut && (
        <span
          className="context-menu-shortcut"
          style={{
            marginLeft: token.marginSM,
            color: !selected && enabled ? token.colorTextSecondary : 'inherit',
          }}
        >
          {item.shortcut}
        </span>
      )}
      {!!item.submenu?.length && (
        <Octicon symbol={chevronRight} height={token.fontSize} />
      )}
    </button>
  )
})

interface IPanelProps {
  readonly menu: IContextMenu
  readonly items: ReadonlyArray<IMenuItem>
  readonly parentRow?: HTMLElement
  readonly onBack?: () => void
  readonly keyboard?: boolean
}

/** Only the expanded branch of the menu tree is mounted. */
function MenuPanel({ menu, items, parentRow, onBack, keyboard }: IPanelProps) {
  const panel = React.useRef<HTMLDivElement>(null)
  const [active, setActive] = React.useState(() =>
    keyboard ? items.findIndex(selectable) : -1
  )
  const [child, setChild] = React.useState<{
    row: HTMLElement
    items: ReadonlyArray<IMenuItem>
    keyboard: boolean
  } | null>(null)

  React.useLayoutEffect(() => {
    positionPanel(
      panel.current,
      parentRow?.getBoundingClientRect() ?? menu.anchor,
      parentRow?.parentElement
    )
  }, [items, menu.anchor, parentRow])

  const open = React.useCallback(
    (index: number, byKeyboard: boolean) => {
      const item = items[index]
      if (!item || !selectable(item) || getContextMenu() !== menu) return
      if (item.submenu?.length) {
        setChild({
          row: panel.current.children[index] as HTMLElement,
          items: item.submenu,
          keyboard: byKeyboard,
        })
      } else {
        menu.close()
        item.action?.()
      }
    },
    [items, menu]
  )

  const pointer = React.useRef<{ x: number; y: number } | null>(null)
  const hover = (event: React.PointerEvent<HTMLDivElement>) => {
    const row = (event.target as Element).closest('button')
    if (!row) return
    const index = Number(row.dataset.index)
    const from = pointer.current
    const x = event.clientX
    const y = event.clientY
    pointer.current = { x, y }
    if (index === active && child) return
    // A diagonal path to the submenu may cross a neighbouring row. Keep the
    // submenu open if the pointer's trajectory reaches its near edge.
    if (child && from && Number.isFinite(x)) {
      if (x === from.x && y === from.y) return
      const bounds = panel.current.nextElementSibling.getBoundingClientRect()
      const edge = from.x < bounds.left ? bounds.left : bounds.right
      const distance = x === from.x ? 0 : (edge - from.x) / (x - from.x)
      const crossing = from.y + (y - from.y) * distance
      if (
        distance >= 1 &&
        crossing >= bounds.top - inset &&
        crossing <= bounds.bottom + inset
      ) {
        return
      }
    }
    const item = items[index]
    setActive(selectable(item) ? index : -1)
    if (selectable(item) && item.submenu?.length) {
      open(index, false)
    } else {
      setChild(null)
    }
  }

  // Capture keys without taking focus or changing the selection in the source field.
  const onKeyDown = React.useEffectEvent((event: KeyboardEvent) => {
    const { key } = event
    if ((event.ctrlKey || event.metaKey) && key.length === 1) {
      menu.close()
      return
    }
    event.stopImmediatePropagation()
    if (key === 'Tab') {
      menu.close()
      return
    }
    event.preventDefault()
    if (key === 'Escape' || (key === 'ArrowLeft' && onBack)) {
      if (onBack) onBack()
      else menu.close()
    } else if (
      key === 'Enter' ||
      key === ' ' ||
      (key === 'ArrowRight' && items[active]?.submenu)
    ) {
      open(active, true)
    } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(key)) {
      const step = key === 'ArrowUp' || key === 'End' ? -1 : 1
      let index =
        key === 'Home'
          ? -1
          : key === 'End' || (active < 0 && step < 0)
            ? 0
            : active
      for (let count = 0; count < items.length; count++) {
        index = (index + step + items.length) % items.length
        if (selectable(items[index])) {
          setActive(index)
          panel.current.children[index].scrollIntoView?.({ block: 'nearest' })
          break
        }
      }
    }
  })

  React.useLayoutEffect(() => {
    if (child) return
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [child])

  const hasChecks = React.useMemo(
    () => items.some(item => item.type === 'checkbox'),
    [items]
  )
  return (
    <>
      <div
        className="context-menu-panel"
        role="menu"
        ref={panel}
        style={panelStyle}
        onPointerOver={hover}
        onPointerMove={child ? hover : undefined}
        onScroll={() => child && setChild(null)}
      >
        {items.map((item, index) => {
          if (item.type === 'separator') {
            const hidden =
              !index ||
              index === items.length - 1 ||
              items[index - 1].type === 'separator'
            return (
              <div
                key={index}
                className="context-menu-separator"
                role="separator"
                hidden={hidden}
                style={{
                  height: token.lineWidth,
                  margin: `${inset}px ${token.marginXS}px`,
                  background: token.colorBorderSecondary,
                }}
              />
            )
          }
          return (
            <MenuCommand
              key={index}
              index={index}
              item={item}
              selected={index === active && selectable(item)}
              hasChecks={hasChecks}
              onOpen={open}
            />
          )
        })}
      </div>
      {child && (
        <MenuPanel
          key={active}
          menu={menu}
          items={child.items}
          parentRow={child.row}
          keyboard={child.keyboard}
          onBack={() => setChild(null)}
        />
      )}
    </>
  )
}

function ContextMenu({ menu }: { readonly menu: IContextMenu }) {
  const host = React.useRef<HTMLDivElement>(null)
  React.useLayoutEffect(() => {
    const dismissOutside = (event: Event) => {
      if (!event.composedPath().includes(host.current)) menu.close()
    }
    window.addEventListener('pointerdown', dismissOutside, true)
    window.addEventListener('contextmenu', dismissOutside, true)
    // Monaco may reposition its internal layers when it gains focus.
    window.addEventListener('scroll', menu.close)
    window.addEventListener('wheel', dismissOutside, {
      capture: true,
      passive: true,
    })
    window.addEventListener('blur', menu.close)
    window.addEventListener('resize', menu.close)
    return () => {
      window.removeEventListener('pointerdown', dismissOutside, true)
      window.removeEventListener('contextmenu', dismissOutside, true)
      window.removeEventListener('scroll', menu.close)
      window.removeEventListener('wheel', dismissOutside, true)
      window.removeEventListener('blur', menu.close)
      window.removeEventListener('resize', menu.close)
    }
  }, [menu.close])

  return createPortal(
    <div
      className="context-menu-host"
      ref={host}
      style={{
        position: 'fixed',
        left: 0,
        top: 0,
        zIndex: token.zIndexPopupBase + 200,
      }}
      onMouseDown={event => event.preventDefault()}
      onContextMenu={event => event.preventDefault()}
    >
      <MenuPanel menu={menu} items={menu.items} />
    </div>,
    document.body
  )
}

export function ContextMenuHost() {
  const menu = React.useSyncExternalStore(
    subscribeToContextMenu,
    getContextMenu
  )
  React.useLayoutEffect(() => {
    document.addEventListener('contextmenu', onTextFieldContextMenu)
    return () => {
      document.removeEventListener('contextmenu', onTextFieldContextMenu)
      getContextMenu()?.close()
    }
  }, [])
  return menu && <ContextMenu key={menu.id} menu={menu} />
}

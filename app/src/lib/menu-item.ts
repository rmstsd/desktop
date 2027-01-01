export interface IMenuItem {
  readonly icon?: React.ReactNode

  /** The user-facing label. */
  readonly label?: string

  /** The action to invoke when the user selects the item. */
  readonly action?: () => void

  /** The type of item. */
  readonly type?: 'separator' | 'checkbox'

  /** Is the menu item checked? Only applies to checkbox type. */
  readonly checked?: boolean

  /** Is the menu item enabled? Defaults to true. */
  readonly enabled?: boolean

  /** Text shown next to a command with a keyboard shortcut. */
  readonly shortcut?: string

  /**
   * Submenu that will appear when hovering this menu item.
   */
  readonly submenu?: ReadonlyArray<this>
}

/**
 * Converts Electron accelerator modifiers to their platform specific
 * name or symbol.
 *
 * Example: CommandOrControl becomes either '⌘' or 'Ctrl' depending on platform.
 *
 * See https://github.com/electron/electron/blob/fb74f55/docs/api/accelerator.md
 */
export function getPlatformSpecificNameOrSymbolForModifier(
  modifier: string
): string {
  switch (modifier.toLowerCase()) {
    case 'cmdorctrl':
    case 'commandorcontrol':
      return __DARWIN__ ? '⌘' : 'Ctrl'

    case 'ctrl':
    case 'control':
      return __DARWIN__ ? '⌃' : 'Ctrl'

    case 'shift':
      return __DARWIN__ ? '⇧' : 'Shift'
    case 'alt':
      return __DARWIN__ ? '⌥' : 'Alt'

    // Mac only
    case 'cmd':
    case 'command':
      return '⌘'
    case 'option':
      return '⌥'

    // Special case space because no one would be able to see it
    case ' ':
      return 'Space'
  }

  // Not a known modifier, likely a normal key
  return modifier
}

export interface IContextMenu {
  readonly id: number
  readonly items: ReadonlyArray<IMenuItem>
  readonly anchor: Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>
  readonly close: () => void
}

let nextId = 0
let activeMenu: IContextMenu | null = null
const listeners = new Set<() => void>()

export function subscribeToContextMenu(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getContextMenu() {
  return activeMenu
}

function setContextMenu(menu: IContextMenu | null) {
  activeMenu = menu
  listeners.forEach(listener => listener())
}

type ContextMenuTrigger =
  | Pick<MouseEvent, 'clientX' | 'clientY' | 'target'>
  | Element

function getAnchor(trigger?: ContextMenuTrigger): IContextMenu['anchor'] {
  if (trigger instanceof Element) {
    return trigger.getBoundingClientRect()
  }
  if (trigger && (trigger.clientX || trigger.clientY)) {
    return {
      left: trigger.clientX,
      right: trigger.clientX,
      top: trigger.clientY,
      bottom: trigger.clientY,
    }
  }

  // Keyboard context-menu events can have no mouse coordinates.
  const target =
    trigger?.target instanceof Element ? trigger.target : document.activeElement
  return (
    target?.closest('button') ??
    target ??
    document.body
  ).getBoundingClientRect()
}

/** Keep actions local and resolve the caller's promise on selection or dismissal. */
export function showContextualMenu(
  items: ReadonlyArray<IMenuItem>,
  trigger?: ContextMenuTrigger,
  update?: Promise<ReadonlyArray<IMenuItem> | undefined>
): Promise<void> {
  activeMenu?.close()
  if (!items.length) return Promise.resolve()

  return new Promise(resolve => {
    const menu: IContextMenu = {
      id: ++nextId,
      items,
      anchor: getAnchor(trigger),
      close: () => {
        if (activeMenu?.id === menu.id) {
          setContextMenu(null)
          resolve()
        }
      },
    }
    setContextMenu(menu)

    // A slow disk check must never replace a newer menu.
    update?.then(
      updated => {
        if (activeMenu === menu && updated) {
          setContextMenu({ ...menu, items: updated })
        }
      },
      error => log.warn('Unable to update context menu', error)
    )
  })
}

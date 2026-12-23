import type { MouseEvent } from 'react'

import { showContextualMenu } from '../../lib/menu-item'

export function showEditMenu(event: MouseEvent) {
  event.preventDefault()
  showContextualMenu([{ role: 'editMenu' }])
}

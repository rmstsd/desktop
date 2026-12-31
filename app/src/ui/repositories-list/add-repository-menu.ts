import { showContextualMenu } from '../../lib/menu-item'
import { PopupType } from '../../models/popup'
import type { Dispatcher } from '../dispatcher'

export type AddRepositoryAction = 'clone' | 'create' | 'add'

export function showAddRepositoryAction(
  dispatcher: Dispatcher,
  action: AddRepositoryAction
) {
  switch (action) {
    case 'clone':
      return dispatcher.showPopup({
        type: PopupType.CloneRepository,
        initialURL: null,
      })
    case 'create':
      return dispatcher.showPopup({ type: PopupType.CreateRepository })
    case 'add':
      return dispatcher.showPopup({ type: PopupType.AddRepository })
  }
}

/** Show the same repository actions from the tab strip and the repository list. */
export function showAddRepositoryMenu(dispatcher: Dispatcher) {
  return showContextualMenu([
    {
      label: '克隆仓库',
      action: () => showAddRepositoryAction(dispatcher, 'clone'),
    },
    {
      label: '新建仓库',
      action: () => showAddRepositoryAction(dispatcher, 'create'),
    },
    {
      label: '添加本地仓库',
      action: () => showAddRepositoryAction(dispatcher, 'add'),
    },
  ])
}

import { showContextualMenu } from '../../lib/menu-item'
import { PopupType } from '../../models/popup'
import type { Dispatcher } from '../dispatcher'

/** Show the same repository actions from the tab strip and the repository list. */
export function showAddRepositoryMenu(dispatcher: Dispatcher) {
  return showContextualMenu([
    {
      label: '克隆仓库',
      action: () =>
        dispatcher.showPopup({
          type: PopupType.CloneRepository,
          initialURL: null,
        }),
    },
    {
      label: '新建仓库',
      action: () => dispatcher.showPopup({ type: PopupType.CreateRepository }),
    },
    {
      label: '添加本地仓库',
      action: () => dispatcher.showPopup({ type: PopupType.AddRepository }),
    },
  ])
}

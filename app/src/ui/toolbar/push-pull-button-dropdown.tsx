import { Button } from '../lib/antd-ui/button'

import { Octicon, OcticonSymbolVariant } from '../octicons'

const forcePushIcon: OcticonSymbolVariant = {
  w: 10,
  h: 16,
  p: [
    'M0 6a.75.75 0 0 0 .974.714L4.469 3.22a.75.75 0 0 1 1.06 0l3.478 3.478a.75.75 ' +
      '0 0 0 .772-1.228L5.53 1.22a.75.75 0 0 0-1.06 0L.22 5.47A.75.75 0 0 0 0 6zm0 ' +
      '3a.75.75 0 0 0 1.28.53l2.97-2.97V14a.75.75 0 1 0 1.5 0V6.56l2.97 2.97a.75.75 ' +
      '0 0 0 1.06-1.06L5.53 4.22a.75.75 0 0 0-1.06 0L.22 8.47A.75.75 0 0 0 0 9z',
  ],
}

interface IForcePushDropdownProps {
  readonly remoteName: string
  readonly askForConfirmationOnForcePush: boolean
  readonly onForcePush: () => void
}

export function ForcePushDropdown({
  remoteName,
  askForConfirmationOnForcePush,
  onForcePush,
}: IForcePushDropdownProps) {
  return (
    <div className="push-pull-dropdown">
      <Button
        variant="secondary"
        className="button-component push-pull-dropdown-item"
        onClick={onForcePush}
      >
        <Octicon symbol={forcePushIcon} />
        <div className="text-container force-push-summary">
          <div className="title force-push-title">强制推送到 {remoteName}</div>
          <div className="detail force-push-description">
            使用本地更改覆盖 {remoteName} 上的所有更改
            {!askForConfirmationOnForcePush && (
              <div className="warning force-push-history-warning">
                <span className="warning-title">警告：</span>
                强制推送会重写远程历史记录。协作者需要重置自己的本地分支，使其与远程历史保持一致。
              </div>
            )}
          </div>
        </div>
      </Button>
    </div>
  )
}

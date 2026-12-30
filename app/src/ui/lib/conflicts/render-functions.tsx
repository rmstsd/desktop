import { Button } from 'antd'
import { Octicon } from '../../octicons'
import * as octicons from '../../octicons/octicons.generated'

export function renderUnmergedFilesSummary(conflictedFilesCount: number) {
  return <h2 className="summary">{conflictedFilesCount} 个文件有冲突</h2>
}

export function renderAllResolved() {
  return (
    <div className="all-conflicts-resolved">
      <div className="green-circle">
        <Octicon symbol={octicons.check} />
      </div>
      <div className="message conflict-resolution-status">所有冲突均已解决</div>
    </div>
  )
}

export function renderShellLink(openThisRepositoryInShell: () => void) {
  return (
    <div className="manual-conflict-resolution-hint">
      <Button
        type="link"
        style={{ padding: 0 }}
        onClick={openThisRepositoryInShell}
      >
        在终端中打开仓库
      </Button>
      ，或关闭此窗口，在其他工具中手动解决冲突。
    </div>
  )
}

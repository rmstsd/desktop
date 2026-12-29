import { Button } from '../antd-ui/button'
import { Octicon } from '../../octicons'
import * as octicons from '../../octicons/octicons.generated'

export function renderUnmergedFilesSummary(conflictedFilesCount: number) {
  // localization, it burns :vampire:
  const message =
    conflictedFilesCount === 1
      ? `1 conflicted file`
      : `${conflictedFilesCount} conflicted files`
  return <h2 className="summary">{message}</h2>
}

export function renderAllResolved() {
  return (
    <div className="all-conflicts-resolved">
      <div className="green-circle">
        <Octicon symbol={octicons.check} />
      </div>
      <div className="message conflict-resolution-status">
        All conflicts resolved
      </div>
    </div>
  )
}

export function renderShellLink(openThisRepositoryInShell: () => void) {
  return (
    <div className="manual-conflict-resolution-hint">
      <Button
        variant="ghost"
        className="link-button-component"
        onClick={openThisRepositoryInShell}
      >
        Open in command line,
      </Button>{' '}
      your tool of choice, or close to resolve manually.
    </div>
  )
}

import { Button, Flex, Tooltip } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import { Octicon } from '../octicons'
import { shell } from '../../lib/app-shell'
import { getRemoteWebURL } from '../../lib/remote-parsing'
import { getOpenInShellLabel } from '../../lib/shells/labels'
import { IRemote } from '../../models/remote'
import { Repository } from '../../models/repository'
import { Dispatcher } from '../dispatcher'
import { RevealInFileManagerLabel } from '../lib/context-menu'
import * as octicons from '../octicons/octicons.generated'

interface IRepositoryActionsProps {
  readonly dispatcher: Dispatcher
  readonly repository: Repository
  readonly remote: IRemote | null
  readonly shellLabel?: string
}

/** Shortcuts for the selected working directory and its remote. */
export function RepositoryActions({
  dispatcher,
  repository,
  remote,
  shellLabel,
}: IRepositoryActionsProps) {
  const showFiles = () => shell.showFolderContents(repository.path)

  const openTerminal = () => dispatcher.openShell(repository.path)

  const openVSCode = () =>
    dispatcher.openInSelectedExternalEditor(
      repository.path,
      'Visual Studio Code',
      null
    )

  const openRemote = async () => {
    const address = remote?.url ?? repository.gitHubRepository?.htmlURL
    const url = address ? getRemoteWebURL(address) : null
    if (url === null) {
      return dispatcher.postError(
        new Error(
          address
            ? '无法在浏览器中打开此远程地址。请检查仓库设置中的远程仓库 URL。'
            : '此仓库尚未配置远程仓库。请先发布仓库或添加远程仓库。'
        )
      )
    }
    const opened = await dispatcher.openInBrowser(url).catch(() => false)
    if (!opened) {
      return dispatcher.postError(new Error('无法在浏览器中打开远程仓库。'))
    }
  }

  const actions = [
    {
      label: RevealInFileManagerLabel,
      icon: octicons.fileDirectory,
      onClick: showFiles,
    },
    {
      label: getOpenInShellLabel(shellLabel),
      icon: octicons.terminal,
      onClick: openTerminal,
    },
    { label: '在 VS Code 中打开', icon: octicons.vscode, onClick: openVSCode },
    { label: '打开远程仓库', icon: octicons.linkExternal, onClick: openRemote },
  ]

  return (
    <Flex
      align="center"
      gap={token.marginXXS}
      style={{ marginLeft: 'auto', flex: 'none' }}
    >
      {actions.map(({ label, icon, onClick }) => (
        <Tooltip key={label} title={label} placement="bottom">
          <Button
            type="text"
            icon={<Octicon symbol={icon} />}
            onClick={onClick}
            style={{
              color: token.colorTextSecondary,
              paddingInline: token.paddingXS,
            }}
          >
            <span className="sr-only">{label}</span>
          </Button>
        </Tooltip>
      ))}
    </Flex>
  )
}

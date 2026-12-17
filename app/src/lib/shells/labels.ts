const shellLabels = new Map([
  ['Command Prompt', '命令提示符'],
  ['Windows Terminal', 'Windows 终端'],
  ['Terminal', '终端'],
])

/** Translate display names without changing the stored shell identifiers. */
export function getShellDisplayName(shell: string) {
  return shellLabels.get(shell) ?? shell
}

/** Match the terminal action to the selection in Settings > Integrations. */
export function getOpenInShellLabel(shell: string | null | undefined) {
  if (!shell || shell === 'Terminal') {
    return '在终端中打开'
  }
  if (shell === 'Command Prompt') {
    return '在命令提示符中打开'
  }
  if (shell === 'Windows Terminal') {
    return '在 Windows 终端中打开'
  }
  return `在 ${shell} 中打开`
}

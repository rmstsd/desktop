import type { MouseEvent } from 'react'
import { shell } from '../../lib/app-shell'

/** Keep external navigation out of the Electron renderer. */
export function openExternalLink(event: MouseEvent<Element>) {
  event.preventDefault()
  const url = event.currentTarget.getAttribute('href')
  if (url) shell.openExternal(url)
}

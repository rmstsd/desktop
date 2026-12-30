import type { MouseEvent } from 'react'

type ButtonClick = (event: MouseEvent<HTMLButtonElement>) => void

export function afterClick(handler: ButtonClick, action: ButtonClick): ButtonClick {
  return event => {
    handler(event)
    action(event)
  }
}

// In destructive dialogs the first submit button is the safe keyboard default.
// Only an explicit confirmation may request the affirmative form action.
export const cancelOnSubmit: ButtonClick = event => {
  if (!event.defaultPrevented) {
    event.preventDefault()
    event.currentTarget.form?.reset()
  }
}

export const confirmAction: ButtonClick = event => {
  if (!event.defaultPrevented) {
    event.preventDefault()
    event.currentTarget.form?.requestSubmit()
  }
}

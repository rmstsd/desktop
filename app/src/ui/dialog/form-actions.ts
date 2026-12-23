import { createElement, type ComponentProps, type MouseEvent } from 'react'

type ButtonClick = (event: MouseEvent<HTMLButtonElement>) => void

export function afterClick(handler: ButtonClick, action: ButtonClick): ButtonClick {
  return event => {
    handler(event)
    action(event)
  }
}

// React Aria may synthesize a keyboard click on keyup. Intercept the browser's
// actual click so Enter cannot submit a form before the cancel handler runs.
export function interceptFormClick(onClick: ButtonClick) {
  return (props: ComponentProps<'button'>) =>
    createElement('button', { ...props, onClickCapture: onClick })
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

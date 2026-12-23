import type { SyntheticEvent } from 'react'

/** Show overflow hints only when the text does not fit its row. */
export function whenClipped<E extends SyntheticEvent<HTMLElement>>(
  handler?: (event: E) => void
) {
  return (event: E) => {
    const target = event.currentTarget
    if (
      target.scrollWidth > target.clientWidth ||
      target.scrollHeight > target.clientHeight
    ) {
      handler?.(event)
    }
  }
}

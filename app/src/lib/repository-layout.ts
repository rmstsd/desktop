import { clamp } from './clamp'
import { IConstrainedValue } from './app-state'

const minimumBranchSidebarWidth = 146

/** Constrain the branch sidebar while leaving room for the other panes. */
export function getBranchSidebarWidth(
  windowWidth: number,
  remainingMinWidth: number,
  preferredWidth?: number
): IConstrainedValue {
  const max = Math.min(windowWidth - remainingMinWidth, 480)
  if (max < minimumBranchSidebarWidth) {
    return { value: 0, min: 0, max: 0 }
  }

  return {
    value:
      preferredWidth ??
      clamp(Math.round(windowWidth * 0.17), minimumBranchSidebarWidth, 240),
    min: minimumBranchSidebarWidth,
    max,
  }
}

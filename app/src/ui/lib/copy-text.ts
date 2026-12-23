import { writeClipboardText } from '../main-process-proxy'

const resets = new WeakMap<HTMLElement, number>()

/** A second copy restarts feedback only for the pressed button. */
export async function copyText(button: Element, value: string) {
  if (!(button instanceof HTMLElement)) return
  if (!(await writeClipboardText(value)) || !button.isConnected) return
  window.clearTimeout(resets.get(button))
  const status = button.querySelector<HTMLElement>('[role=status]')
  button.dataset.copied = 'true'
  if (status) status.textContent = '已复制'
  resets.set(
    button,
    window.setTimeout(() => {
      delete button.dataset.copied
      if (status) status.textContent = ''
      resets.delete(button)
    }, 2000)
  )
}

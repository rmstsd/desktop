import { UNSAFE_PortalProvider } from 'react-aria/PortalProvider'
import { modalVariants } from '@heroui/styles'
import * as React from 'react'
import classNames from 'classnames'

import { createUniqueId, releaseUniqueId } from '../lib/id-pool'
import { getTitleBarHeight } from './title-bar'
import { isTopMostDialog } from '../dialog/is-top-most'
import { isMacOSSonomaOrLater, isMacOSVentura } from '../../lib/get-os'
import { sendDialogDidOpen } from '../main-process-proxy'

/**
 * Class name used for elements that should be focused initially when a dialog
 * is shown.
 */
export const DialogPreferredFocusClassName = 'dialog-preferred-focus'

export interface IDialogStackContext {
  /** Whether or not this dialog is the top most one in the stack to be
   * interacted with by the user. This will also determine if event listeners
   * will be active or not. */
  isTopMost: boolean
}

export const DialogStackContext = React.createContext<IDialogStackContext>({
  isTopMost: false,
})

/**
 * The time (in milliseconds) from when the dialog is mounted
 * until it can be dismissed. See the isAppearing property in
 * IWindowState for more information.
 */
const dismissGracePeriodMs = 250

/**
 * The time (in milliseconds) that we should wait after focusing before we
 * re-enable click dismissal.
 */
const DisableClickDismissalDelay = 500

/**
 * Title bar height in pixels
 */
const titleBarHeight = getTitleBarHeight()

interface IWindowActions {
  readonly headingId: string
  readonly dismiss: () => void
  readonly submit: (event: React.FormEvent<HTMLFormElement>) => void
}

interface IWindowProps {
  readonly children: (actions: IWindowActions) => React.ReactNode
  readonly id?: string
  readonly titleId?: string
  readonly backdropDismissable?: boolean
  readonly dismissDisabled?: boolean
  readonly onDismissed?: () => void
  readonly onSubmit?: () => void
  readonly className?: string
  readonly focusCloseButtonOnOpen?: boolean
  readonly onDialogRef?: (ref: HTMLDialogElement | null) => void
}

type WindowProps = IWindowProps &
  (
    | { readonly role: 'alertdialog'; readonly ariaDescribedBy: string }
    | { readonly role?: 'dialog'; readonly ariaDescribedBy?: string }
  )

interface IWindowState {
  readonly isAppearing: boolean
}

/** Owns the Chromium top layer, Electron focus and native dismissal events.
 * HeroUI overlays must share the active dialog's portal container. */
export class ModalHost extends React.Component<WindowProps, IWindowState> {
  public static contextType = DialogStackContext
  declare public context: React.ContextType<typeof DialogStackContext>

  private checkIsTopMostDialog = isTopMostDialog(
    () => {
      this.onDialogIsTopMost()
    },
    () => {
      this.onDialogIsNotTopMost()
    }
  )

  private dialogElement: HTMLDialogElement | null = null
  private dismissGraceTimeoutId?: number

  /**
   * The element within this dialog that last had keyboard focus while the
   * dialog was the top-most one. Used to restore focus to the element that
   * triggered a nested dialog once that nested dialog is dismissed (rather than
   * moving focus back to the first suitable child).
   */
  private lastFocusedElement: HTMLElement | null = null

  private disableClickDismissalTimeoutId: number | null = null
  private disableClickDismissal = false

  /**
   * Resize observer used for tracking width changes and
   * refreshing the internal codemirror instance when
   * they occur
   */
  private readonly resizeObserver: ResizeObserver
  private resizeDebounceId: number | null = null

  public constructor(props: WindowProps) {
    super(props)
    this.state = { isAppearing: true }

    // Observe size changes and let codemirror know
    // when it needs to refresh.
    this.resizeObserver = new ResizeObserver(this.scheduleResizeEvent)
  }

  private scheduleResizeEvent = () => {
    if (this.resizeDebounceId !== null) {
      cancelAnimationFrame(this.resizeDebounceId)
      this.resizeDebounceId = null
    }
    this.resizeDebounceId = requestAnimationFrame(this.onResized)
  }

  /**
   * Attempt to ensure that the entire dialog is always visible. Chromium
   * takes care of positioning the dialog when we initially show it but
   * subsequent resizes of either the dialog (such as when switching tabs
   * in the preferences dialog) or the Window doesn't affect positioning.
   */
  private onResized = () => {
    if (!this.dialogElement) {
      return
    }

    const { offsetTop, offsetHeight } = this.dialogElement

    // Not much we can do if the dialog is bigger than the window
    if (offsetHeight > window.innerHeight - titleBarHeight) {
      return
    }

    const padding = 10
    const overflow = offsetTop + offsetHeight + padding - window.innerHeight

    if (overflow > 0) {
      const top = Math.max(titleBarHeight, offsetTop - overflow)
      this.dialogElement.style.top = `${top}px`
    }
  }

  private clearDismissGraceTimeout() {
    if (this.dismissGraceTimeoutId !== undefined) {
      window.clearTimeout(this.dismissGraceTimeoutId)
      this.dismissGraceTimeoutId = undefined
    }
  }

  private scheduleDismissGraceTimeout() {
    this.clearDismissGraceTimeout()

    this.dismissGraceTimeoutId = window.setTimeout(
      this.onDismissGraceTimer,
      dismissGracePeriodMs
    )
  }

  private onDismissGraceTimer = () => {
    this.setState({ isAppearing: false })

    this.dialogElement?.dispatchEvent(
      new CustomEvent('dialog-appeared', {
        bubbles: true,
        cancelable: false,
      })
    )
  }

  private isBackdropDismissable() {
    return this.props.backdropDismissable !== false
  }

  private isDismissable() {
    return this.props.dismissDisabled !== true
  }

  private readonly generatedTitleId = createUniqueId(
    `Dialog_${this.props.id ?? 'title'}`
  )

  private get titleId() {
    return this.props.titleId ?? this.generatedTitleId
  }

  public componentDidMount() {
    sendDialogDidOpen()
    this.checkIsTopMostDialog(this.context.isTopMost)
  }

  protected onDialogIsTopMost() {
    if (this.dialogElement == null) {
      return
    }

    if (!this.dialogElement.open) {
      this.dialogElement.showModal()
    }

    this.dialogElement.addEventListener('focusin', this.onDialogFocusIn)

    // Provide an event that components can subscribe to in order to perform
    // tasks such as re-layout after the dialog is visible
    this.dialogElement.dispatchEvent(
      new CustomEvent('dialog-show', {
        bubbles: true,
        cancelable: false,
      })
    )

    this.setState({ isAppearing: true })
    this.scheduleDismissGraceTimeout()

    // If we're regaining top-most status after a nested dialog was dismissed,
    // restore focus to the element that previously had it (typically the
    // control that opened the nested dialog) rather than moving focus back to
    // the first suitable child.
    if (
      this.lastFocusedElement !== null &&
      this.dialogElement.contains(this.lastFocusedElement)
    ) {
      this.lastFocusedElement.focus()

      // If focusing the last focused element didn't work (it may have been
      // disabled or removed from the DOM) then we should move focus to the
      // first suitable child.
      if (document.activeElement !== this.lastFocusedElement) {
        this.lastFocusedElement = null
        this.focusFirstSuitableChild()
      }
    } else {
      this.focusFirstSuitableChild()
    }

    window.addEventListener('focus', this.onWindowFocus)

    this.resizeObserver.observe(this.dialogElement)
    window.addEventListener('resize', this.scheduleResizeEvent)
  }

  protected onDialogIsNotTopMost() {
    this.dialogElement?.removeEventListener('focusin', this.onDialogFocusIn)

    if (this.dialogElement !== null && this.dialogElement.open) {
      this.dialogElement?.close()
    }

    this.clearDismissGraceTimeout()

    window.removeEventListener('focus', this.onWindowFocus)
    document.removeEventListener('mouseup', this.onDocumentMouseUp)

    this.resizeObserver.disconnect()
    window.removeEventListener('resize', this.scheduleResizeEvent)
  }

  /**
   * Keeps track of the element within this dialog that most recently had
   * keyboard focus. See `lastFocusedElement` for how this is used.
   */
  private onDialogFocusIn = (e: FocusEvent) => {
    if (
      e.target instanceof HTMLElement &&
      e.target !== this.dialogElement &&
      this.dialogElement?.contains(e.target)
    ) {
      this.lastFocusedElement = e.target
    }
  }

  /**
   * Attempts to move keyboard focus to the first _suitable_ child of the
   * dialog.
   *
   * Prefer the safe action in destructive dialogs regardless of button order.
   * This logic originates from the macOS human interface guidelines.
   *
   * From https://developer.apple.com/design/human-interface-guidelines/macos/windows-and-views/dialogs/:
   *
   *   "Users sometimes press Return merely to dismiss a dialog, without
   *   reading its content, so it’s crucial that a default button initiate
   *   a harmless action. [...] when a dialog may result in a destructive
   *   action, Cancel can be set as the default button."
   *
   * The same guidelines also has this to say about focus:
   *
   *   "Set the initial focus to the first location that accepts user input.
   *    Doing so lets the user begin entering data immediately, without needing
   *    to click a specific item like a text field or list."
   *
   * In attempting to follow the guidelines outlined above we follow a priority
   * order in determining the first suitable child.
   *
   *  1. An element marked with the `DialogPreferredFocusClassName` class.
   *     Sometimes we just need a specific element to get focus first, and it's
   *     hard to fit it into the rest of these generic focus rules.
   *
   *  2. The element with the lowest positive tabIndex
   *     This might sound counterintuitive but imagine the following pseudo
   *     dialog this would be button D as button D would be the first button
   *     to get focused when hitting Tab.
   *
   *     <dialog>
   *      <button>A</button>
   *      <button tabIndex=3>B</button>
   *      <button tabIndex=2>C</button>
   *      <button tabIndex=1>D</button>
   *     </dialog>
   *
   *  3. The first element which is either implicitly keyboard focusable (like a
   *     text input field) or explicitly focusable through tabIndex=0 (like a TabBar
   *     tab)
   *
   *  4. The first submit button. We use this as a proxy for what macOS HIG calls
   *     "default button". It's not the same thing but for our purposes it's close
   *     enough.
   *
   *  5. Any remaining button
   *
   *  6. The dialog close button
   *
   */
  public focusFirstSuitableChild() {
    const dialog = this.dialogElement

    if (dialog === null) {
      return
    }

    const selector = [
      'input:not([type=hidden]):not(:disabled):not([tabindex="-1"])',
      'textarea:not(:disabled):not([tabindex="-1"])',
      'button:not(:disabled):not([tabindex="-1"])',
      '[tabindex]:not(:disabled):not([tabindex="-1"])',
    ].join(', ')

    // Element marked as "preferred" to have the focus when dialog is shown
    let firstPreferred: HTMLElement | null = null

    // The element which has the lowest explicit tab index (i.e. greater than 0)
    let firstExplicit: { 0: number; 1: HTMLElement | null } = [Infinity, null]

    // First submit button
    let firstSubmitButton: HTMLElement | null = null

    // The first button-like element (input, submit, reset etc)
    let firstButton: HTMLElement | null = null

    // The first element which is either implicitly keyboard focusable (like a
    // text input field) or explicitly focusable through tabIndex=0 (like an
    // anchor tag masquerading as a button)
    let firstTabbable: HTMLElement | null = null

    const closeButton = dialog.querySelector(
      ':scope > .dialog-header button.close'
    )

    if (
      closeButton instanceof HTMLElement &&
      this.props.focusCloseButtonOnOpen
    ) {
      closeButton.focus()
      return
    }

    const excludedInputTypes = [
      ':not([type=button])',
      ':not([type=submit])',
      ':not([type=reset])',
      ':not([type=hidden])',
      ':not([type=radio])',
    ]

    const preferredFirstSelector = `.${DialogPreferredFocusClassName}`
    const inputSelector = `input${excludedInputTypes.join('')}, textarea`
    const buttonSelector =
      'input[type=button], input[type=submit], input[type=reset], button'

    const submitSelector = 'input[type=submit], button[type=submit]'

    for (const candidate of dialog.querySelectorAll(selector)) {
      if (!(candidate instanceof HTMLElement) || candidate === closeButton) {
        continue
      }

      const tabIndex = parseInt(candidate.getAttribute('tabindex') || '', 10)

      if (
        firstPreferred === null &&
        candidate.matches(preferredFirstSelector)
      ) {
        firstPreferred = candidate
      } else if (tabIndex > 0 && tabIndex < firstExplicit[0]) {
        firstExplicit = [tabIndex, candidate]
      } else if (
        firstTabbable === null &&
        (candidate.matches(inputSelector) ||
          (tabIndex === 0 && !candidate.matches(buttonSelector)))
      ) {
        firstTabbable = candidate
      } else if (
        firstSubmitButton === null &&
        candidate.matches(submitSelector)
      ) {
        firstSubmitButton = candidate
      } else if (firstButton === null && candidate.matches(buttonSelector)) {
        firstButton = candidate
      }
    }

    const focusCandidates = [
      firstPreferred,
      firstExplicit[1],
      firstTabbable,
      firstSubmitButton,
      firstButton,
      closeButton,
    ]

    for (const focusCandidate of focusCandidates) {
      if (focusCandidate instanceof HTMLElement) {
        focusCandidate.focus()
        break
      }
    }
  }

  private onWindowFocus = () => {
    // On Windows and Linux, a click which focuses the window will also get
    // passed down into the DOM. But we don't want to dismiss the dialog based
    // on that click. See https://github.com/desktop/desktop/issues/2486.
    // macOS normally automatically disables "click-through" behavior but
    // we've intentionally turned that off so we need to apply the same
    // behavior regardless of platform.
    // See https://github.com/desktop/desktop/pull/3843.
    this.clearClickDismissalTimer()

    this.disableClickDismissal = true

    this.disableClickDismissalTimeoutId = window.setTimeout(() => {
      this.disableClickDismissal = false
      this.disableClickDismissalTimeoutId = null
    }, DisableClickDismissalDelay)
  }

  private clearClickDismissalTimer() {
    if (this.disableClickDismissalTimeoutId) {
      window.clearTimeout(this.disableClickDismissalTimeoutId)
      this.disableClickDismissalTimeoutId = null
    }
  }

  public componentWillUnmount() {
    releaseUniqueId(this.generatedTitleId)

    this.checkIsTopMostDialog(false)
  }

  public componentDidUpdate() {
    this.checkIsTopMostDialog(this.context.isTopMost)
  }

  private onDialogCancel = (e: Event | React.SyntheticEvent) => {
    e.preventDefault()
    this.onDismiss()
  }

  private onDialogMouseDown = (e: React.MouseEvent<HTMLElement>) => {
    if (e.defaultPrevented) {
      return
    }

    if (!this.isDismissable() || !this.isBackdropDismissable()) {
      return
    }

    // This event handler catches the onClick event of buttons in the
    // dialog. Ie, if someone hits enter inside the dialog form an onClick
    // event will be raised on the the submit button which isn't what we
    // want so we'll make sure that the original target for the event is
    // our own dialog element.
    if (e.target !== this.dialogElement) {
      return
    }

    if (!this.mouseEventIsInsideDialog(e)) {
      // Ignore the first backdrop click right after the window's been focused.
      // It could be the click that focused the window, in which case we don't
      // want to dismiss the dialog. Only ignore backdrop clicks, not clicks on
      // interactive elements like buttons.
      if (this.disableClickDismissal) {
        this.disableClickDismissal = false
        this.clearClickDismissalTimer()
        return
      }

      // The user has pressed down on their pointer device outside of the
      // dialog (i.e. on the backdrop). Now we subscribe to the global
      // mouse up event where we can make sure that they release the pointer
      // device on the backdrop as well.
      document.addEventListener('mouseup', this.onDocumentMouseUp, {
        once: true,
      })
    }
  }

  private mouseEventIsInsideDialog(
    e: React.MouseEvent<HTMLElement> | MouseEvent
  ) {
    // it's possible that we've been unmounted
    if (this.dialogElement === null) {
      return false
    }

    const isInTitleBar = e.clientY <= titleBarHeight

    if (isInTitleBar) {
      return false
    }

    // Figure out if the user clicked on the backdrop or in the dialog itself.
    const rect = this.dialogElement.getBoundingClientRect()

    // http://stackoverflow.com/a/26984690/2114
    const isInDialog =
      rect.top <= e.clientY &&
      e.clientY <= rect.top + rect.height &&
      rect.left <= e.clientX &&
      e.clientX <= rect.left + rect.width

    return isInDialog
  }

  /**
   * Subscribed to from the onDialogMouseDown when the user
   * presses down on the backdrop, ensures that we only dismiss
   * the dialog if they release their pointer device over the
   * backdrop as well (as opposed to over the dialog itself).
   */
  private onDocumentMouseUp = (e: MouseEvent) => {
    if (!e.defaultPrevented && !this.mouseEventIsInsideDialog(e)) {
      e.preventDefault()
      this.onDismiss()
    }
  }

  private onDialogRef = (e: HTMLDialogElement | null) => {
    // We need to explicitly subscribe to and unsubscribe from the dialog
    // element as react doesn't yet understand the element and which events
    // it has.
    if (!e) {
      if (this.dialogElement) {
        this.dialogElement.removeEventListener('cancel', this.onDialogCancel)
      }
    } else {
      e.addEventListener('cancel', this.onDialogCancel)
    }

    this.dialogElement = e
    this.props.onDialogRef?.(e)
  }

  private onKeyDown = (event: React.KeyboardEvent) => {
    if (event.defaultPrevented) {
      return
    }

    const shortcutKey = __DARWIN__ ? event.metaKey : event.ctrlKey
    if ((shortcutKey && event.key === 'w') || event.key === 'Escape') {
      this.onDialogCancel(event)
    }

    // N.B. - The following focus management is not needed to trap focus.
    // Possibly a Chromium update will fix this. On Windows, chromium appears to
    // briefly move the focus out of the dialog and then back in when the user
    // presses Tab (or Shift Tab) to the cycle back to top or bottom of
    // focusable elements in a dialog. For screen reader users, this results in
    // the undesired behavior of redundantly announcing the dialog contents
    // along with the first focusable element on alert dialogs because NVDA is
    // receiving the signal of "opening the dialog" again.
    if (event.key === 'Tab' && __WIN32__ && this.props.role === 'alertdialog') {
      const focusableElements =
        this.dialogElement?.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        )
      if (focusableElements && focusableElements.length > 0) {
        const isTabForward = !event.shiftKey
        const compareElement = isTabForward
          ? focusableElements[focusableElements.length - 1]
          : focusableElements[0]
        if (document.activeElement === compareElement) {
          event.preventDefault()
          // Move focus back to the first or focusable last element
          const nextFocusElement = isTabForward
            ? focusableElements[0]
            : focusableElements[focusableElements.length - 1]
          nextFocusElement.focus()
        }
      }
    }
  }

  private onDismiss = () => {
    if (this.isDismissable() && !this.state.isAppearing) {
      if (this.props.onDismissed) {
        this.props.onDismissed()
      }
    }
  }

  private onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()

    if (this.props.onSubmit) {
      this.props.onSubmit()
    } else {
      this.onDismiss()
    }
  }

  /**
   * Gets the aria-labelledby and aria-describedby attributes for the dialog
   * element.
   *
   * The correct semantics are that the dialog element should have the
   * aria-labelledby and the aria-describedby is optional unless the dialog has
   * a role of alertdialog, in which case both are required.
   *
   * However, macOS VoiceOver is not consistent. We have different implementations for it.
   */
  private getAriaAttributes() {
    if (isMacOSVentura()) {
      /*
       * macOs Ventura introduced a regression in that:
       *
       * For role of 'dialog' (default),  the aria-labelledby is not announced and
       *    if provided prevents the aria-describedby from being announced. Thus,
       *    this method will add the aria-labelledby to the aria-describedby in this
       *    case.
       *
       * For role of 'alertdialog', the aria-labelledby is announced but not the
       *    aria-describedby. Thus, this method will add both to the
       *    aria-labelledby.
       *
       * Neither of the above is semantically correct tho, hopefully, macOs will be
       * fixed in a future release. The issue is known for macOS versions 13.0 to
       * the current version of 13.5 as of 2023-07-31.
       *
       * A known macOS behavior is that if two ids are provided to the
       * aria-describedby only the first one is announced with a note about the
       * second one existing. This currently does not impact us as we only provide
       * one id for non-alert dialogs and the alert dialogs are handled with the
       * `aria-labelledby` where both ids are announced
       */
      if (this.props.role === 'alertdialog') {
        return {
          'aria-labelledby': `${this.titleId} ${this.props.ariaDescribedBy}`,
        }
      }

      return {
        'aria-describedby': `${this.titleId} ${
          this.props.ariaDescribedBy ?? ''
        }`,
      }
    }

    if (isMacOSSonomaOrLater() && this.props.role !== 'alertdialog') {
      // macOS Sonoma introduced a regression in that: For role of 'dialog', the
      // aria-labelledby is not announced. However, if the dialog has a child
      // with a role of header (aka h* elemeent) it will be announced as long as
      // the aria-labelledby is NOT provided.
      return {
        'aria-describedby': this.props.ariaDescribedBy,
      }
    }

    // correct semantics
    return {
      'aria-labelledby': this.titleId,
      'aria-describedby': this.props.ariaDescribedBy,
    }
  }

  public render() {
    return (
      <dialog
        ref={this.onDialogRef}
        id={this.props.id}
        role={this.props.role}
        onMouseDown={this.onDialogMouseDown}
        onKeyDown={this.onKeyDown}
        className={classNames(modalVariants().dialog(), this.props.className)}
        {...this.getAriaAttributes()}
        tabIndex={-1}
      >
        <UNSAFE_PortalProvider getContainer={() => this.dialogElement}>
          {this.props.children({
            headingId: this.titleId,
            dismiss: this.onDismiss,
            submit: this.onSubmit,
          })}
        </UNSAFE_PortalProvider>
      </dialog>
    )
  }
}

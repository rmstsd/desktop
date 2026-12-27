import * as React from 'react'
import classNames from 'classnames'
import { Modal as AntModal } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'

import { createUniqueId, releaseUniqueId } from '../lib/id-pool'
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

interface IWindowActions {
  readonly headingId: string
  readonly dismiss: () => void
  readonly submit: (event?: React.FormEvent<HTMLFormElement>) => void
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
  readonly width?: React.CSSProperties['width']
  readonly focusCloseButtonOnOpen?: boolean
  readonly onDialogRef?: (ref: HTMLElement | null) => void
}

type WindowProps = IWindowProps &
  (
    | { readonly role: 'alertdialog'; readonly ariaDescribedBy: string }
    | { readonly role?: 'dialog'; readonly ariaDescribedBy?: string }
  )

interface IWindowState {
  readonly isAppearing: boolean
  readonly isOpen: boolean
}

/** 用 Ant Design 的 Modal 承载应用内对话框，并保留焦点管理、快捷键与
 * Electron 窗口相关的关闭规则。 */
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

  private contentElement: HTMLElement | null = null
  private dismissGraceTimeoutId?: number
  private isMounted = false

  /**
   * The element within this dialog that last had keyboard focus while the
   * dialog was the top-most one. Used to restore focus to the element that
   * triggered a nested dialog once that nested dialog is dismissed (rather than
   * moving focus back to the first suitable child).
   */
  private lastFocusedElement: HTMLElement | null = null

  private disableClickDismissalTimeoutId: number | null = null
  private disableClickDismissal = false

  public constructor(props: WindowProps) {
    super(props)
    this.state = { isAppearing: true, isOpen: false }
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
    if (this.isMounted) {
      this.setState({ isAppearing: false })
    }

    this.contentElement?.dispatchEvent(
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
    this.isMounted = true
    sendDialogDidOpen()
    this.checkIsTopMostDialog(this.context.isTopMost)
  }

  public componentDidUpdate(_prevProps: WindowProps, prevState: IWindowState) {
    this.checkIsTopMostDialog(this.context.isTopMost)

    if (!prevState.isOpen && this.state.isOpen) {
      this.onDialogOpened()
    } else if (prevState.isOpen && !this.state.isOpen) {
      this.onDialogClosed()
    }
  }

  public componentWillUnmount() {
    this.isMounted = false
    releaseUniqueId(this.generatedTitleId)
    this.checkIsTopMostDialog(false)
    this.onDialogClosed()
  }

  protected onDialogIsTopMost() {
    if (!this.isMounted) {
      return
    }

    this.setState({ isOpen: true, isAppearing: true })
  }

  protected onDialogIsNotTopMost() {
    if (this.isMounted) {
      this.setState({ isOpen: false })
    }
  }

  /** 对话框显示后接管焦点并通知内部组件重新布局。 */
  private onDialogOpened() {
    const element = this.contentElement

    if (element === null) {
      return
    }

    element.addEventListener('focusin', this.onDialogFocusIn)

    this.restoreFocus()

    window.addEventListener('focus', this.onWindowFocus)
    document.addEventListener('keydown', this.onDocumentKeyDown)
    this.scheduleDismissGraceTimeout()
  }

  /** 对话框隐藏或卸载时解除监听，并通知等待关闭的组件。 */
  private onDialogClosed() {
    const element = this.contentElement

    element?.removeEventListener('focusin', this.onDialogFocusIn)

    this.clearDismissGraceTimeout()

    window.removeEventListener('focus', this.onWindowFocus)
    document.removeEventListener('keydown', this.onDocumentKeyDown)

    this.clearClickDismissalTimer()
    this.disableClickDismissal = false

    element?.dispatchEvent(
      new CustomEvent('dialog-close', {
        bubbles: true,
        cancelable: false,
      })
    )
  }

  /** 恢复上一次的焦点，否则聚焦到第一个合适的子元素。 */
  private restoreFocus() {
    const element = this.contentElement

    if (element === null) {
      return
    }

    if (
      this.lastFocusedElement !== null &&
      element.contains(this.lastFocusedElement)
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
  }

  /**
   * Keeps track of the element within this dialog that most recently had
   * keyboard focus. See `lastFocusedElement` for how this is used.
   */
  private onDialogFocusIn = (e: FocusEvent) => {
    if (
      e.target instanceof HTMLElement &&
      e.target !== this.contentElement &&
      this.contentElement?.contains(e.target)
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
    const dialog = this.contentElement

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

  private onDocumentKeyDown = (event: KeyboardEvent) => {
    if (event.defaultPrevented) {
      return
    }

    const shortcutKey = __DARWIN__ ? event.metaKey : event.ctrlKey
    if (shortcutKey && event.key === 'w') {
      event.preventDefault()
      this.onDismiss()
    }
  }

  private onDialogCancel = (
    event:
      | React.MouseEvent<HTMLButtonElement>
      | React.KeyboardEvent<HTMLElement>
  ) => {
    event.preventDefault()

    // 忽略窗口刚获得焦点时落到遮罩上的那一次点击，避免误关闭对话框。
    if (event.type !== 'keydown' && this.disableClickDismissal) {
      this.disableClickDismissal = false
      this.clearClickDismissalTimer()
      return
    }

    this.onDismiss()
  }

  private onAfterOpenChange = (open: boolean) => {
    if (!open) {
      return
    }

    const element = this.contentElement

    // 等浮层真正可见后再测量路径，避免隐藏期间的零宽度清空文件名。
    element?.dispatchEvent(
      new CustomEvent('dialog-show', { bubbles: true, cancelable: false })
    )

    // 动画结束后若焦点还没落进对话框内容里，再补一次。
    if (element !== null && !element.contains(document.activeElement)) {
      this.restoreFocus()
    }
  }

  private onContentRef = (element: HTMLDivElement | null) => {
    this.contentElement = element
    this.props.onDialogRef?.(element)
  }

  private onDismiss = () => {
    if (this.isDismissable() && !this.state.isAppearing) {
      if (this.props.onDismissed) {
        this.props.onDismissed()
      }
    }
  }

  private onSubmit = (e?: React.FormEvent<HTMLFormElement>) => {
    e?.preventDefault()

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
    const isOpen = this.state.isOpen

    return (
      <AntModal
        open={isOpen}
        forceRender
        centered
        title={null}
        footer={null}
        closable={false}
        keyboard
        width={
          this.props.width ??
          `min(${token.fontSize * 50}px, calc(100vw - ${token.marginLG * 2}px))`
        }
        mask={{
          closable: this.isBackdropDismissable() && this.isDismissable(),
        }}
        onCancel={this.onDialogCancel}
        afterOpenChange={this.onAfterOpenChange}
        className={classNames('dialog', this.props.className)}
        rootClassName="app-modal-root"
        styles={{
          container: {
            padding: 0,
            overflow: 'hidden',
            borderRadius: token.borderRadiusLG,
          },
          body: {
            padding: 0,
            minWidth: 0,
            overflowWrap: 'anywhere',
          },
        }}
      >
        <div
          ref={this.onContentRef}
          id={this.props.id}
          role={this.props.role ?? 'dialog'}
          tabIndex={-1}
          className="app-modal-dialog"
          style={{
            width: '100%',
            minWidth: 0,
            maxWidth: '100%',
            maxHeight: `calc(100vh - ${token.marginLG * 2}px)`,
          }}
          {...this.getAriaAttributes()}
        >
          {this.props.children({
            headingId: this.titleId,
            dismiss: this.onDismiss,
            submit: this.onSubmit,
          })}
        </div>
      </AntModal>
    )
  }
}

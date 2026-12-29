interface IScrollPosition {
  scrollTop: number
  readonly scrollHeight: number
}

/**
 * The mouse scroller was built in conjunction with the drag functionality.
 * Its purpose is to provide the ability to scroll a scrollable element when
 * the mouse gets close to the scrollable elements edge.
 *
 * Thus, it is built on the premise that we are providing it a scrollable
 * element and will continually provide it the mouse's position.
 * (which is tracked as part of drag event)
 *
 * Note: This implementation only accounts for vertical scrolling, but
 * horizontal scrolling would just be a matter of the same logic for left and
 * right bounds.
 */
class MouseScroller {
  private readonly lists = new WeakMap<Element, IScrollPosition>()
  private scrollTimer: number | undefined
  private defaultScrollEdge = 30
  private scrollSpeed = 5

  /** Monaco moves row containers itself, so native scrollTop stays at zero. */
  public registerScrollable(element: HTMLElement, list: IScrollPosition) {
    this.lists.set(element, list)
    return () => this.lists.delete(element)
  }

  /**
   * If provided element or a parent of that element is scrollable, it starts
   * scrolling based on the mouse's position.
   */
  public setupMouseScroll(element: Element, mouseY: number) {
    const scrollable = this.getClosestScrollElement(element)
    if (scrollable === null) {
      this.clearScrollTimer()
      return
    }

    this.updateMouseScroll(scrollable, mouseY)
  }

  /**
   * The scrolling action is wrapped in a continual time out, it will
   * continue to scroll until it reaches the end of the scroll area.
   */
  private updateMouseScroll(scrollable: Element, mouseY: number) {
    window.clearTimeout(this.scrollTimer)

    if (this.scrollVerticallyOnMouseNearEdge(scrollable, mouseY)) {
      this.scrollTimer = window.setTimeout(() => {
        this.updateMouseScroll(scrollable, mouseY)
      }, 30)
    }
  }

  /**
   * Cleat the scroller's timeout.
   */
  public clearScrollTimer() {
    window.clearTimeout(this.scrollTimer)
  }

  /**
   * Method to scroll elements based on the mouse position. If the user moves
   * their mouse near to the edge of the scrollable container, then, we want to
   * invoke the scroll.
   *
   * Returns false if mouse is not positioned near the edge of the scroll area
   * or the the scroll position is already at end of scroll area.
   */
  private scrollVerticallyOnMouseNearEdge(
    scrollable: Element,
    mouseY: number
  ): boolean {
    // how far away from the edge of container to invoke scroll
    const { top, bottom } = scrollable.getBoundingClientRect()
    const position = this.lists.get(scrollable) ?? scrollable
    const distanceFromBottom = bottom - mouseY
    const distanceFromTop = mouseY - top

    if (distanceFromBottom > 0 && distanceFromBottom < this.defaultScrollEdge) {
      const scrollDistance = this.getScrollDistance(distanceFromBottom)
      const limit = Math.max(0, position.scrollHeight - scrollable.clientHeight)
      if (position.scrollTop >= limit) {
        return false
      }
      position.scrollTop = Math.min(limit, position.scrollTop + scrollDistance)
      return true
    }

    if (distanceFromTop > 0 && distanceFromTop < this.defaultScrollEdge) {
      const scrollDistance = this.getScrollDistance(distanceFromTop)
      if (position.scrollTop <= 0) {
        return false
      }
      position.scrollTop = Math.max(0, position.scrollTop - scrollDistance)
      return true
    }

    return false
  }

  /**
   * Calculate the scroll amount (which in turn is scroll speed). It uses the
   * distance from the scroll edge to get faster as the user moves their mouse
   * closer to the edge.
   */
  private getScrollDistance(distanceFromScrollEdge: number) {
    const intensity = this.defaultScrollEdge / distanceFromScrollEdge
    return this.scrollSpeed * intensity
  }

  /**
   * Method to determine if an element is scrollable if not finds the closest
   * parent that is scrollable or returns null.
   */
  private getClosestScrollElement(element: Element): Element | null {
    const { position: elemPosition } = getComputedStyle(element)

    if (elemPosition === 'fixed') {
      return null
    }

    if (this.lists.has(element) || this.isScrollable(element)) {
      return element
    }

    let parent: Element | null
    for (parent = element; (parent = parent.parentElement); ) {
      if (this.lists.has(parent)) {
        return parent
      }
      const { position: parentPosition } = getComputedStyle(parent)

      // exclude static parents
      if (elemPosition === 'absolute' && parentPosition === 'static') {
        continue
      }

      if (this.isScrollable(parent) && this.hasScrollableContent(parent)) {
        return parent
      }
    }

    return null
  }

  /**
   * Determines if element is scrollable based on elements styles.
   */
  private isScrollable(element: Element): boolean {
    const style = getComputedStyle(element)
    const overflowRegex = /(auto|scroll)/
    return overflowRegex.test(
      style.overflow + style.overflowY + style.overflowX
    )
  }

  /**
   * Determines if there is content overflow that could be handled by a
   * scrollbar
   */
  private hasScrollableContent(scrollable: Element): boolean {
    return scrollable.clientHeight < scrollable.scrollHeight
  }
}

export const mouseScroller = new MouseScroller()

import { Flex } from 'antd'
import * as React from 'react'

import { CSSTransition, TransitionGroup } from 'react-transition-group'
import type { TransitionProps } from 'react-transition-group/Transition'

interface ISuggestedActionGroup {
  readonly children?: React.ReactNode

  /**
   * `primary` groups are visually distinct from `normal`
   * ones for emphasis. Defaults to `normal`.
   */
  readonly type?: 'normal' | 'primary'

  /**
   * What animation, if any, should be applied to the group.
   * `replace` animation should only be used with a single
   * component at once.
   */
  readonly transitions?: 'replace'

  /**
   * Pass `false` to skip enter/exit transitions, which
   * can be useful during initial component loading. Only used
   * if `transitions` is also included.
   *
   * Defaults to `true` (enabled transitions)
   */
  readonly enableTransitions?: boolean
}

// TransitionGroup keeps the outgoing action mounted while the new one enters.
// Each keyed action needs its own DOM ref throughout that overlap.
function ActionTransition({
  children,
  ...transition
}: React.PropsWithChildren<
  Pick<
    TransitionProps<HTMLDivElement>,
    'in' | 'appear' | 'enter' | 'exit' | 'onExited'
  >
>) {
  const nodeRef = React.useRef<HTMLDivElement>(null)
  return (
    <CSSTransition
      {...transition}
      nodeRef={nodeRef}
      classNames="replace"
      timeout={{ enter: 750, exit: 500 }}
    >
      <div className="suggested-action-transition" ref={nodeRef}>{children}</div>
    </CSSTransition>
  )
}

/**
 * Wraps a list of suggested action components with extra styling
 * and animations.
 */
export const SuggestedActionGroup: React.FunctionComponent<
  ISuggestedActionGroup
> = props => {
  const cn = 'suggested-action-group ' + (props.type ? props.type : 'normal')
  if (props.transitions === 'replace') {
    const enableTransitions = props.enableTransitions ?? true
    return (
      <TransitionGroup
        enter={enableTransitions}
        exit={enableTransitions}
        className={cn + ' replace'}
      >
        {React.Children.map(props.children, action =>
          action == null ? null : <ActionTransition>{action}</ActionTransition>
        )}
      </TransitionGroup>
    )
  }
  return (
    <Flex vertical={true} className={cn}>
      {props.children}
    </Flex>
  )
}

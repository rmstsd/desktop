import { Popover } from '../lib/antd-ui/popover'
import { controlAttributes } from '../lib/aria-types'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button } from '../lib/antd-ui/button'
import { interceptFormClick } from '../dialog/form-actions'
import * as React from 'react'

interface IWhitespaceHintPopoverProps {
  readonly anchor: HTMLElement | null
  readonly anchorPosition: 'left top' | 'right top'
  /** Called when the user changes the hide whitespace in diffs setting. */
  readonly onHideWhitespaceInDiffChanged: (checked: boolean) => void
  readonly onDismissed: () => void
}

export class WhitespaceHintPopover extends React.Component<IWhitespaceHintPopoverProps> {
  public render() {
    return (
      <Popover.Content
        isOpen
        triggerRef={{ current: this.props.anchor }}
        placement={this.props.anchorPosition}
        containerPadding={10}
        onOpenChange={open => {
          if (!open) this.onDismissed()
        }}
        className="popover popover-component whitespace-hint appear-shake"
      >
        <Popover.Arrow />
        <Popover.Dialog
          className="popover-content"
          {...controlAttributes({
            labelledby: 'whitespace-hint-header',
            describedby: 'whitespace-hint-message',
          })}
        >
          <h3 id="whitespace-hint-header">要显示空白字符更改吗？</h3>
          <p id="whitespace-hint-message" className="byline">
            隐藏空白字符更改时，无法选择代码行。
          </p>
          <div className="popover-footer">
            <ButtonGroup className="button-group">
              <Button
                variant="secondary"
                className="button-component"
                type="reset"
                render={interceptFormClick(this.onDismissed)}
              >
                否
              </Button>
              <Button
                variant="primary"
                className="button-component"
                type="submit"
                render={interceptFormClick(this.onShowWhitespaceChanges)}
              >
                是
              </Button>
            </ButtonGroup>
          </div>
        </Popover.Dialog>
      </Popover.Content>
    )
  }

  private onShowWhitespaceChanges = (
    event: React.MouseEvent<HTMLButtonElement>
  ) => {
    event.preventDefault()
    this.props.onHideWhitespaceInDiffChanged(false)
    this.props.onDismissed()
  }

  private onDismissed = (event?: React.MouseEvent | MouseEvent) => {
    event?.preventDefault()
    this.props.onDismissed()
  }
}

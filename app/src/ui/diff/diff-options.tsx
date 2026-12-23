import { Popover } from '@heroui/react/popover'
import { controlAttributes } from '../lib/aria-types'
import { Radio } from '@heroui/react/radio'
import { Checkbox } from '@heroui/react/checkbox'
import { Label } from '@heroui/react/label'
import { RadioGroup } from '@heroui/react/radio-group'
import { Button as HeroButton } from '@heroui/react/button'
import { Fieldset } from '@heroui/react/fieldset'
import * as React from 'react'

import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'

import { Tooltip } from '@heroui/react/tooltip'
import { createObservableRef } from '../lib/observable-ref'

interface IDiffOptionsProps {
  readonly isInteractiveDiff: boolean
  readonly hideWhitespaceChanges: boolean
  readonly onHideWhitespaceChangesChanged: (
    hideWhitespaceChanges: boolean
  ) => void

  readonly showSideBySideDiff: boolean
  readonly onShowSideBySideDiffChanged: (showSideBySideDiff: boolean) => void

  /** Called when the user opens the diff options popover */
  readonly onDiffOptionsOpened: () => void
}

interface IDiffOptionsState {
  readonly isPopoverOpen: boolean
}

export class DiffOptions extends React.Component<
  IDiffOptionsProps,
  IDiffOptionsState
> {
  private innerButtonRef = createObservableRef<HTMLButtonElement>()
  private diffOptionsRef = React.createRef<HTMLDivElement>()
  private gearIconRef = React.createRef<HTMLSpanElement>()

  public constructor(props: IDiffOptionsProps) {
    super(props)
    this.state = {
      isPopoverOpen: false,
    }
  }

  private onButtonClick = (event: React.MouseEvent) => {
    event.preventDefault()
    if (this.state.isPopoverOpen) {
      this.closePopover()
    } else {
      this.openPopover()
    }
  }

  private openPopover = () => {
    this.setState(prevState => {
      if (!prevState.isPopoverOpen) {
        this.props.onDiffOptionsOpened()
        return { isPopoverOpen: true }
      }
      return null
    })
  }

  private closePopover = () => {
    this.setState(prevState => {
      if (prevState.isPopoverOpen) {
        return { isPopoverOpen: false }
      }

      return null
    })
  }

  private onHideWhitespaceChangesChanged = (checked: boolean) => {
    return this.props.onHideWhitespaceChangesChanged(checked)
  }

  public render() {
    const buttonLabel = '差异显示选项'
    return (
      <div className="diff-options-component" ref={this.diffOptionsRef}>
        <Tooltip delay={400}>
          <HeroButton
            variant="ghost"
            size="sm"
            aria-label={buttonLabel}
            onClick={this.onButtonClick}
            aria-expanded={this.state.isPopoverOpen}
            ref={this.innerButtonRef}
          >
            <span ref={this.gearIconRef}>
              <Octicon symbol={octicons.gear} />
            </span>
            <Octicon symbol={octicons.triangleDown} />
          </HeroButton>
          <Tooltip.Content>
            <div className="tooltip-content">{buttonLabel}</div>
          </Tooltip.Content>
        </Tooltip>
        {this.state.isPopoverOpen && this.renderPopover(buttonLabel)}
      </div>
    )
  }

  private renderPopover(header: string) {
    return (
      <Popover.Content
        isOpen
        triggerRef={{ current: this.gearIconRef.current }}
        placement="bottom end"
        containerPadding={10}
        onOpenChange={open => {
          if (!open) this.closePopover()
        }}
        className="popover popover-component diff-options-overlay"
      >
        <Popover.Arrow />
        <Popover.Dialog
          className="popover-content"
          {...controlAttributes({ labelledby: 'diff-options-popover-header' })}
        >
          <h3 id="diff-options-popover-header">{header}</h3>
          {this.renderHideWhitespaceChanges()}
          {this.renderShowSideBySide()}
        </Popover.Dialog>
      </Popover.Content>
    )
  }

  private renderShowSideBySide() {
    return (
      <RadioGroup
        value={this.props.showSideBySideDiff ? 'Split' : 'Unified'}
        onChange={value =>
          this.props.onShowSideBySideDiffChanged(value === 'Split')
        }
      >
        <Label>差异显示方式</Label>
        <Radio className="radio-button-component" value={String('Unified')}>
          <Radio.Content>
            <Radio.Control>
              <Radio.Indicator />
            </Radio.Control>
            <Label>统一视图</Label>
          </Radio.Content>
        </Radio>
        <Radio className="radio-button-component" value={String('Split')}>
          <Radio.Content>
            <Radio.Control>
              <Radio.Indicator />
            </Radio.Control>
            <Label>并排视图</Label>
          </Radio.Content>
        </Radio>
      </RadioGroup>
    )
  }

  private renderHideWhitespaceChanges() {
    return (
      <Fieldset>
        <Fieldset.Legend>空白字符</Fieldset.Legend>
        <Checkbox
          className="checkbox-component"
          isSelected={this.props.hideWhitespaceChanges}
          onChange={this.onHideWhitespaceChangesChanged}
          onDoubleClick={event => event.stopPropagation()}
        >
          <Checkbox.Content>
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Label>隐藏空白字符更改</Label>
          </Checkbox.Content>
        </Checkbox>
        {this.props.isInteractiveDiff && (
          <p className="secondary-text">
            隐藏空白字符时，将无法单独选择行或代码块。
          </p>
        )}
      </Fieldset>
    )
  }
}

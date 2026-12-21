import { Label } from '@heroui/react/label'
import { RadioGroup } from '@heroui/react/radio-group'
import { Button as HeroButton } from '@heroui/react/button'
import { Fieldset } from '@heroui/react/fieldset'
import * as React from 'react'
import { Checkbox, CheckboxValue } from '../lib/checkbox'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'
import { RadioButton } from '../lib/radio-button'
import {
  Popover,
  PopoverAnchorPosition,
  PopoverDecoration,
} from '../lib/popover'
import { Tooltip, TooltipDirection } from '../lib/tooltip'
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
        <HeroButton
          variant="ghost"
          size="sm"
          aria-label={buttonLabel}
          onClick={this.onButtonClick}
          aria-expanded={this.state.isPopoverOpen}
          ref={this.innerButtonRef}
        >
          <Tooltip
            target={this.innerButtonRef}
            direction={TooltipDirection.NORTH}
            applyAriaDescribedBy={false}
          >
            {buttonLabel}
          </Tooltip>
          <span ref={this.gearIconRef}>
            <Octicon symbol={octicons.gear} />
          </span>
          <Octicon symbol={octicons.triangleDown} />
        </HeroButton>
        {this.state.isPopoverOpen && this.renderPopover(buttonLabel)}
      </div>
    )
  }

  private renderPopover(header: string) {
    return (
      <Popover
        ariaLabelledby="diff-options-popover-header"
        anchor={this.gearIconRef.current}
        anchorPosition={PopoverAnchorPosition.BottomRight}
        decoration={PopoverDecoration.Balloon}
        onMousedownOutside={this.closePopover}
        onClickOutside={this.closePopover}
      >
        <h3 id="diff-options-popover-header">{header}</h3>
        {this.renderHideWhitespaceChanges()}
        {this.renderShowSideBySide()}
      </Popover>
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
        <RadioButton value="Unified" label="统一视图" />
        <RadioButton value="Split" label="并排视图" />
      </RadioGroup>
    )
  }

  private renderHideWhitespaceChanges() {
    return (
      <Fieldset>
        <Fieldset.Legend>空白字符</Fieldset.Legend>
        <Checkbox
          value={
            this.props.hideWhitespaceChanges
              ? CheckboxValue.On
              : CheckboxValue.Off
          }
          onChange={this.onHideWhitespaceChangesChanged}
          label="隐藏空白字符更改"
        />
        {this.props.isInteractiveDiff && (
          <p className="secondary-text">
            隐藏空白字符时，将无法单独选择行或代码块。
          </p>
        )}
      </Fieldset>
    )
  }
}

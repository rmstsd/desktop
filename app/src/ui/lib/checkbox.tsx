import * as React from 'react'
import { Checkbox as HeroCheckbox } from '@heroui/react/checkbox'
import { Label } from '@heroui/react/label'
import classNames from 'classnames'

/** The possible values for a Checkbox component. */
export enum CheckboxValue {
  On,
  Off,
  Mixed,
}

interface ICheckboxProps {
  /** Is the component disabled. */
  readonly disabled?: boolean

  /** The current value of the component. */
  readonly value: CheckboxValue

  /** The function to call on value change. */
  readonly onChange?: (checked: boolean) => void

  /** The tab index of the input element. */
  readonly tabIndex?: number

  /** The label for the checkbox. */
  readonly label?: string | React.JSX.Element

  /** An id of label of a checkbox (when built in label won't work) */
  readonly ariaLabelledBy?: string

  /** An aria description of a checkbox - intended to provide more verbose
   * information than a label that a the user might need */
  readonly ariaDescribedBy?: string

  readonly className?: string
}

/** The mixed state is checked so one click deselects the entire group. */
export class Checkbox extends React.Component<ICheckboxProps> {
  private readonly input = React.createRef<HTMLInputElement>()

  public focus() {
    this.input.current?.focus()
  }

  private onDoubleClick = (event: React.MouseEvent) => {
    // A double click on a file checkbox must not open the file.
    event.stopPropagation()
  }

  public render() {
    const { value, label, onChange, disabled, tabIndex } = this.props
    return (
      <HeroCheckbox
        className={classNames('checkbox-component', this.props.className)}
        inputRef={this.input}
        isSelected={value !== CheckboxValue.Off}
        isIndeterminate={value === CheckboxValue.Mixed}
        isDisabled={disabled}
        onChange={onChange}
        onDoubleClick={this.onDoubleClick}
        excludeFromTabOrder={tabIndex === -1}
        aria-describedby={this.props.ariaDescribedBy}
        aria-labelledby={this.props.ariaLabelledBy}
      >
        <HeroCheckbox.Content>
          <HeroCheckbox.Control>
            <HeroCheckbox.Indicator />
          </HeroCheckbox.Control>
          {label && <Label>{label}</Label>}
        </HeroCheckbox.Content>
      </HeroCheckbox>
    )
  }
}

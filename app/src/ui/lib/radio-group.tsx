import { RadioGroup as HeroRadioGroup } from '@heroui/react/radio-group'
import * as React from 'react'
import { RadioButton } from './radio-button'

interface IRadioGroupProps<T> {
  /** The id of the element that serves as the menu's accessibility label */
  readonly ariaLabelledBy?: string

  /**
   * The currently selected item, denoted by its key.
   */
  readonly selectedKey: T

  /**
   * The keys of the radio buttons to display, in order of the radio buttons.
   */
  readonly radioButtonKeys: ReadonlyArray<T>

  /** Optional class for radio group*/
  readonly className?: string

  /**
   * A function that's called whenever the selected item changes, either
   * as a result of a click using a pointer device or as a result of the user
   * hitting an up/down while the component has focus.
   *
   * The key argument corresponds to the key property of the selected item.
   */
  readonly onSelectionChanged: (key: T) => void

  /** Optional: The onDoubleClick event handler for radio button */
  readonly onRadioButtonDoubleClick?: (
    key: T,
    event: React.MouseEvent<HTMLLabelElement>
  ) => void

  /** Render radio button label contents */
  readonly renderRadioButtonLabelContents: (key: T) => React.JSX.Element | string

  /**
   * Optional: Render supporting text shown below a radio button's label and
   * associated with it as an accessible description.
   */
  readonly renderRadioButtonDescription?: (
    key: T
  ) => React.JSX.Element | string | undefined
}

/**
 * A component for presenting a small number of choices to the user.
 */
export class RadioGroup<T extends React.Key> extends React.Component<
  IRadioGroupProps<T>
> {
  private onSelectionChanged = (value: string) => {
    const key = this.props.radioButtonKeys.find(k => String(k) === value)
    if (key !== undefined) {
      this.props.onSelectionChanged(key)
    }
  }

  public render() {
    const { selectedKey, radioButtonKeys } = this.props
    return (
      <HeroRadioGroup
        value={String(selectedKey)}
        onChange={this.onSelectionChanged}
        aria-labelledby={this.props.ariaLabelledBy}
        className={this.props.className}
      >
        {radioButtonKeys.map(key => (
          <RadioButton
            key={key}
            value={key}
            tabIndex={key === selectedKey ? 0 : -1}
            onDoubleClick={this.props.onRadioButtonDoubleClick}
            description={this.props.renderRadioButtonDescription?.(key)}
          >
            {this.props.renderRadioButtonLabelContents(key)}
          </RadioButton>
        ))}
      </HeroRadioGroup>
    )
  }
}

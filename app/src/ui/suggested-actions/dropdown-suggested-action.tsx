import { Button, Dropdown, Flex } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import { Octicon } from '../octicons'
import { triangleDown } from '../octicons/octicons.generated'
import { controlAttributes } from '../lib/aria-types'

import * as React from 'react'

import { MenuIDs } from '../../models/menu-ids'
import { executeMenuItemById } from '../main-process-proxy'
import { sendNonFatalException } from '../../lib/helpers/non-fatal-exception'
import classNames from 'classnames'

export interface IDropdownSuggestedActionOption {
  readonly id: string
  readonly label: string
  readonly description?: string | React.JSX.Element
  /**
   * The title, or "header" text for a suggested
   * action.
   */
  readonly title?: string

  /**
   * A text or set of elements used to present information
   * to the user about how and where to access the action
   * outside of the suggested action.
   */
  readonly discoverabilityContent?: string | React.JSX.Element

  /**
   * A callback which is invoked when the user clicks
   * or activates the action using their keyboard.
   */
  readonly onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void

  /**
   * Whether or not the action should be disabled. Disabling
   * the action means that the button will no longer be
   * clickable.
   */
  readonly disabled?: boolean

  /**
   * An image to illustrate what this component's action does
   */
  readonly image?: React.JSX.Element

  /**
   * The id of the menu item backing this action.
   * When the action is invoked the menu item specified
   * by this id will be executed.
   */
  readonly menuItemId?: MenuIDs
}

export interface IDropdownSuggestedActionProps {
  /** The possible suggested next actions to select from
   *
   * This component assumes this is not an empty array.
   */
  readonly suggestedActions: ReadonlyArray<IDropdownSuggestedActionOption>

  /** The value of the selected next action to initialize the component with */
  readonly selectedActionValue?: string

  readonly onSuggestedActionChanged: (action: string) => void

  /**
   * An optional additional class name to set in order to be able to apply
   * specific styles to the dropdown suggested next action
   */
  readonly className?: string
}

interface IDropdownSuggestedActionState {
  readonly selectedActionValue: string
}

export class DropdownSuggestedAction extends React.Component<
  IDropdownSuggestedActionProps,
  IDropdownSuggestedActionState
> {
  private get selectedAction() {
    const selectedAction = this.props.suggestedActions.find(
      a => a.id === this.state.selectedActionValue
    )
    if (selectedAction === undefined) {
      // Shouldn't happen .. but if it did we don't want to crash app, but we want to tell dev what is up
      sendNonFatalException(
        'NoSuggestedActionsProvided',
        new Error(
          'The DropdownSuggestedActions component was provided an empty array. It requires an array of at least one item.'
        )
      )
    }
    return selectedAction
  }

  public constructor(props: IDropdownSuggestedActionProps) {
    super(props)

    const { selectedActionValue, suggestedActions } = props
    const firstActionValue = suggestedActions[0].id

    this.state = {
      selectedActionValue: selectedActionValue ?? firstActionValue,
    }
  }

  private onActionSelectionChange = (id: string) => {
    this.setState({ selectedActionValue: id })
    this.props.onSuggestedActionChanged(id)
  }

  private onActionSubmitted = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (this.selectedAction === undefined) {
      // Just a type check
      return
    }

    const { onClick, menuItemId } = this.selectedAction
    onClick?.(e)

    if (!e.defaultPrevented && menuItemId !== undefined) {
      executeMenuItemById(menuItemId)
    }
  }

  public render() {
    if (this.selectedAction === undefined) {
      // Just a type check
      return
    }

    const { description, image, discoverabilityContent, disabled, id, title } =
      this.selectedAction

    const className = classNames(
      'suggested-action',
      'primary',
      this.props.className
    )

    return (
      <div className={className}>
        {image && (
          <div className="image-wrapper suggested-action-illustration">
            {image}
          </div>
        )}
        <div className="text-wrapper suggested-action-description">
          <h2>{title}</h2>
          {description && <p className="description">{description}</p>}
          {discoverabilityContent && (
            <p className="discoverability">{discoverabilityContent}</p>
          )}
        </div>
        <Flex
          className="action-button-group"
          wrap
          gap={token.marginXS}
          justify="end"
        >
          <Button
            type="primary"
            className="button-component invoke-button"
            disabled={disabled}
            onClick={this.onActionSubmitted}
          >
            {this.selectedAction.label}
          </Button>
          <Dropdown
            trigger={['click']}
            placement="bottomRight"
            menu={{
              selectable: true,
              selectedKeys: [id],
              items: this.props.suggestedActions.map(item => ({
                key: item.id,
                label: item.label,
              })),
              onClick: ({ key }) => this.onActionSelectionChange(key),
            }}
          >
            <Button
              type="primary"
              className="button-component dropdown-button"
              {...controlAttributes({ label: '此分支的建议操作' })}
            >
              <Octicon symbol={triangleDown} />
            </Button>
          </Dropdown>
        </Flex>
      </div>
    )
  }
}

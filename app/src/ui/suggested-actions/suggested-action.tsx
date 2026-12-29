import { Button, Flex, Typography } from 'antd'
import * as React from 'react'
import { desktopToken as token } from '../lib/antd-theme'

interface ISuggestedActionProps {
  /**
   * The title, or "header" text for a suggested
   * action.
   */
  readonly title: string

  /**
   * An optional description to be rendered directly
   * underneath the title.
   */
  readonly description?: string | React.JSX.Element

  /**
   * A text or set of elements used to present information
   * to the user about how and where to access the action
   * outside of the suggested action.
   */
  readonly discoverabilityContent?: string | React.JSX.Element

  /**
   * The text, or "label", for the action button.
   */
  readonly buttonText: string | React.JSX.Element

  /**
   * A callback which is invoked when the user clicks
   * or activates the action using their keyboard.
   */
  readonly onClick: (e: React.MouseEvent<HTMLButtonElement>) => void

  /**
   * The type of action, currently supported actions are
   * normal, and primary. Primary actions are visually
   * distinct from normal actions in order to stand out
   * as a highly probable next step action.
   */
  readonly type?: 'normal' | 'primary'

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
}

/**
 * A small container component for rendering a "suggested action",
 * which was first used in the "No Changes" view. An action is
 * usually contained within an `SuggestedActionGroup`, which visually
 * connects one or more actions. An action component has a title,
 * a description, a button label, and an optional image.
 */
export class SuggestedAction extends React.Component<ISuggestedActionProps> {
  public render() {
    const primary = this.props.type === 'primary'
    const {
      image,
      title,
      description,
      discoverabilityContent,
      buttonText,
      onClick,
      disabled,
    } = this.props
    return (
      <Flex
        className="workspace-suggested-action"
        align="center"
        wrap={true}
        gap={token.marginSM}
        style={{
          padding: token.padding,
          background: primary ? token.colorPrimaryBg : token.colorBgLayout,
          borderRadius: token.borderRadiusLG,
          overflowWrap: 'anywhere',
        }}
      >
        {image}
        <Flex
          className="suggested-action-description"
          vertical={true}
          gap={token.marginXXS}
          style={{ flex: '1 1 22em', minWidth: 0 }}
        >
          <Typography.Text strong={true} style={{ fontSize: token.fontSizeLG }}>
            {title}
          </Typography.Text>
          {description && (
            <Typography.Text type="secondary">{description}</Typography.Text>
          )}
          {discoverabilityContent && (
            <Typography.Text type="secondary">
              {discoverabilityContent}
            </Typography.Text>
          )}
        </Flex>
        <Button
          type={primary ? 'primary' : 'default'}
          disabled={disabled}
          onClick={onClick}
          style={{
            maxWidth: '100%',
            whiteSpace: 'normal',
            height: 'auto',
            minHeight: token.controlHeight,
          }}
        >
          {buttonText}
        </Button>
      </Flex>
    )
  }
}

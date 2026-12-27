import { Button, Checkbox, Flex, Popover, Segmented, Typography } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'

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

/** Controls the reading layout and whitespace handling for the current diff. */
export function DiffOptions(props: IDiffOptionsProps) {
  const label = '差异显示选项'
  return (
    <Popover
      title={label}
      placement="bottomRight"
      trigger="click"
      onOpenChange={open => {
        if (open) {
          props.onDiffOptionsOpened()
        }
      }}
      content={
        <Flex vertical={true} gap={token.marginSM} style={{ maxWidth: '20em' }}>
          <Segmented
            block={true}
            value={props.showSideBySideDiff ? 'split' : 'unified'}
            options={[
              { label: '统一视图', value: 'unified', title: '' },
              { label: '并排视图', value: 'split', title: '' },
            ]}
            onChange={value =>
              props.onShowSideBySideDiffChanged(value === 'split')
            }
          />
          <Checkbox
            checked={props.hideWhitespaceChanges}
            onChange={event =>
              props.onHideWhitespaceChangesChanged(event.target.checked)
            }
          >
            隐藏空白字符更改
          </Checkbox>
          {props.isInteractiveDiff && (
            <Typography.Text type="secondary">
              隐藏空白字符时，将无法单独选择行或代码块。
            </Typography.Text>
          )}
        </Flex>
      }
    >
      <Button
        type="text"
        title={label}
        icon={<Octicon symbol={octicons.gear} />}
      />
    </Popover>
  )
}

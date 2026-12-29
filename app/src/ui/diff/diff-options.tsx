import { Checkbox, Flex, Segmented, Tooltip } from 'antd'
import { desktopToken as token } from '../lib/antd-theme'

interface IDiffOptionsProps {
  readonly isInteractiveDiff: boolean
  readonly hideWhitespaceChanges: boolean
  readonly onHideWhitespaceChangesChanged: (
    hideWhitespaceChanges: boolean
  ) => void

  readonly showSideBySideDiff: boolean
  readonly onShowSideBySideDiffChanged: (showSideBySideDiff: boolean) => void
}

/** Controls the reading layout and whitespace handling for the current diff. */
export function DiffOptions(props: IDiffOptionsProps) {
  return (
    <Flex
      className="file-diff-options"
      align="center"
      wrap={true}
      gap={token.marginSM}
      style={{ minWidth: 0, rowGap: token.marginXXS, marginInlineStart: 'auto' }}
    >
      <Segmented
        className="diff-layout-switcher"
        size="small"
        value={props.showSideBySideDiff ? 'split' : 'unified'}
        options={[
          { label: '统一视图', value: 'unified', title: '' },
          { label: '并排视图', value: 'split', title: '' },
        ]}
        onChange={value => props.onShowSideBySideDiffChanged(value === 'split')}
      />
      <Tooltip
        title={
          props.isInteractiveDiff
            ? '隐藏空白字符时，将无法单独选择行或代码块。'
            : null
        }
      >
        <Checkbox
          className="diff-hide-whitespace"
          checked={props.hideWhitespaceChanges}
          onChange={event =>
            props.onHideWhitespaceChangesChanged(event.target.checked)
          }
        >
          隐藏空白字符更改
        </Checkbox>
      </Tooltip>
    </Flex>
  )
}

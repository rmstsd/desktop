import { Checkbox, Flex, Form, Select, Typography } from 'antd'
import { useSyncExternalStore } from 'react'
import { desktopToken as token } from '../lib/antd-theme'
import { tabSizeDefault } from '../../lib/stores/app-store'
import {
  type INumberFormat,
  numberFormats,
  numberFormatFromKey,
  numberFormatToKey,
} from '../../models/formatting-preferences'
import { formatNumber } from '../../lib/format-number'

interface IAppearanceProps {
  readonly selectedTabSize: number
  readonly onSelectedTabSizeChanged: (tabSize: number) => void
  readonly alwaysShowWorktreeList: boolean
  readonly onAlwaysShowWorktreeListChanged: (value: boolean) => void
  readonly selectedNumberFormat: INumberFormat
  readonly onSelectedNumberFormatChanged: (format: INumberFormat) => void
}

const numberOptions = numberFormats.map(format => ({
  value: numberFormatToKey(format),
  label: formatNumber(1234567.89, format),
}))
const tabSizeOptions = [1, 2, 3, 4, 5, 6, 8, 10, 12].map(value => ({
  value,
  label: value === tabSizeDefault ? `${value}（默认）` : String(value),
}))

function subscribeToResize(onResize: () => void) {
  window.addEventListener('resize', onResize)
  return () => window.removeEventListener('resize', onResize)
}

// 下拉列表可向上或向下展开，预留一行给选择框及浮层边距。
function getListHeight() {
  const rows = Math.floor(window.innerHeight / 2 / token.controlHeight) - 1
  return Math.max(1, Math.min(8, rows)) * token.controlHeight
}

export function Appearance(props: IAppearanceProps) {
  const selectProps = {
    listHeight: useSyncExternalStore(subscribeToResize, getListHeight),
    virtual: false,
  }

  return (
    <Flex
      className="dialog-content appearance-settings"
      vertical={true}
      gap={token.marginLG}
      style={{
        paddingInline: token.paddingLG,
        paddingTop: token.paddingXS,
        paddingBottom: token.paddingSM,
        minWidth: 0,
      }}
    >
      <Flex
        className="appearance-format-settings"
        vertical={true}
        gap={token.marginSM}
      >
        <Typography.Title level={5} style={{ margin: 0 }}>
          格式
        </Typography.Title>
        <Form.Item
          className="number-format-field"
          label="数字格式"
          htmlFor="preferences-number-format"
          style={{ margin: 0 }}
        >
          <Select
            id="preferences-number-format"
            {...selectProps}
            value={numberFormatToKey(props.selectedNumberFormat)}
            options={numberOptions}
            onChange={value =>
              props.onSelectedNumberFormatChanged(numberFormatFromKey(value))
            }
          />
        </Form.Item>
      </Flex>
      <Flex
        className="appearance-workspace-settings"
        vertical={true}
        gap={token.marginSM}
        style={{
          borderTop: `${token.lineWidth}px solid ${token.colorBorderSecondary}`,
          paddingTop: token.padding,
        }}
      >
        <Typography.Title level={5} style={{ margin: 0 }}>
          工作空间
        </Typography.Title>
        <Form.Item
          className="diff-tab-size-field"
          label="差异视图制表符宽度"
          htmlFor="preferences-tab-size"
          style={{ margin: 0 }}
        >
          <Select<number>
            id="preferences-tab-size"
            {...selectProps}
            value={props.selectedTabSize}
            options={tabSizeOptions}
            onChange={props.onSelectedTabSizeChanged}
          />
        </Form.Item>
        <Checkbox
          className="always-show-worktree-list"
          checked={props.alwaysShowWorktreeList}
          onChange={event =>
            props.onAlwaysShowWorktreeListChanged(event.target.checked)
          }
        >
          始终显示工作树列表
        </Checkbox>
      </Flex>
    </Flex>
  )
}

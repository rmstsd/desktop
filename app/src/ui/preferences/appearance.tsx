import { Checkbox, Flex, Form, Select, Typography } from 'antd'
import { useSyncExternalStore } from 'react'
import { desktopToken as token } from '../lib/antd-theme'
import { tabSizeDefault } from '../../lib/stores/app-store'
import {
  DateFormat,
  TimeFormat,
  INumberFormat,
  dateFormats,
  timeFormats,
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
  readonly selectedDateFormat: DateFormat
  readonly onSelectedDateFormatChanged: (format: DateFormat) => void
  readonly selectedTimeFormat: TimeFormat
  readonly onSelectedTimeFormatChanged: (format: TimeFormat) => void
  readonly selectedNumberFormat: INumberFormat
  readonly onSelectedNumberFormatChanged: (format: INumberFormat) => void
  readonly preferAbsoluteDates: boolean
  readonly onPreferAbsoluteDatesChanged: (value: boolean) => void
}

const dateOptions = dateFormats.map(({ pattern, example }) => ({
  value: pattern,
  label: `${example} （${pattern}）`,
}))
const timeOptions = timeFormats.map(({ pattern, example }) => ({
  value: pattern,
  label: `${example} （${pattern}）`,
}))
const numberOptions = numberFormats.map(format => ({
  value: numberFormatToKey(format),
  label: formatNumber(1234567.89, format),
}))
const tabSizeOptions = [1, 2, 3, 4, 5, 6, 8, 10, 12].map(value => ({
  value,
  label: value === tabSizeDefault ? `${value}（默认）` : String(value),
}))

const fieldStyle = { flex: '1 1 18em', minWidth: 0, margin: 0 }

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
        <Flex
          className="preferences-date-format"
          wrap={true}
          gap={token.marginSM}
        >
          <Form.Item
            className="date-format-field"
            label="日期格式"
            htmlFor="preferences-date-format"
            style={fieldStyle}
          >
            <Select<DateFormat>
              id="preferences-date-format"
              {...selectProps}
              value={props.selectedDateFormat}
              options={dateOptions}
              onChange={props.onSelectedDateFormatChanged}
            />
          </Form.Item>
          <Form.Item
            className="time-format-field"
            label="时间格式"
            htmlFor="preferences-time-format"
            style={fieldStyle}
          >
            <Select<TimeFormat>
              id="preferences-time-format"
              {...selectProps}
              value={props.selectedTimeFormat}
              options={timeOptions}
              onChange={props.onSelectedTimeFormatChanged}
            />
          </Form.Item>
        </Flex>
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
        <Checkbox
          className="prefer-absolute-dates"
          checked={props.preferAbsoluteDates}
          onChange={event =>
            props.onPreferAbsoluteDatesChanged(event.target.checked)
          }
        >
          优先显示绝对日期
        </Checkbox>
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

import { ListBox } from '../lib/antd-ui/list-box'
import { Select } from '../lib/antd-ui/select'
import { Label } from '../lib/antd-ui/label'
import { Checkbox } from '../lib/antd-ui/checkbox'
import { Modal } from '../lib/antd-ui/modal'
import * as React from 'react'

import { tabSizeDefault } from '../../lib/stores/app-store'
import {
  DateFormat,
  TimeFormat,
  INumberFormat,
  dateFormats,
  timeFormats,
  numberFormats,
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

export class Appearance extends React.Component<IAppearanceProps> {
  private onSelectedTabSizeChanged = (value: string) => {
    this.props.onSelectedTabSizeChanged(parseInt(value))
  }

  private onDateFormatChanged = (value: string) => {
    const match = dateFormats.find(f => f.pattern === value)
    if (match !== undefined) {
      this.props.onSelectedDateFormatChanged(match.pattern)
    }
  }

  private onTimeFormatChanged = (value: string) => {
    const match = timeFormats.find(f => f.pattern === value)
    if (match !== undefined) {
      this.props.onSelectedTimeFormatChanged(match.pattern)
    }
  }

  private onNumberFormatChanged = (value: string) => {
    const match = numberFormats.find(n => numberFormatToKey(n) === value)
    if (match) {
      this.props.onSelectedNumberFormatChanged(match)
    }
  }

  private onPreferAbsoluteDatesChanged = (checked: boolean) => {
    this.props.onPreferAbsoluteDatesChanged(checked)
  }

  private onAlwaysShowWorktreeListChanged = (checked: boolean) => {
    this.props.onAlwaysShowWorktreeListChanged(checked)
  }

  private renderFormatting() {
    return (
      <div className="appearance-section formatting-section">
        <h2 id="formatting-heading">格式</h2>

        <div className="row-component">
          <Select
            className="select-component"
            value={this.props.selectedDateFormat ?? null}
            onChange={key => {
              if (key !== null) {
                this.onDateFormatChanged(String(key))
              }
            }}
          >
            <Label>日期格式</Label>
            <Select.Trigger>
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                {dateFormats.map(({ pattern, example }) => (
                  <ListBox.Item
                    key={pattern}
                    id={String(pattern)}
                    textValue={[example, '(', pattern, ')']
                      .filter(Boolean)
                      .join('')}
                  >
                    {example} ({pattern})
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>

          <Select
            className="select-component"
            value={this.props.selectedTimeFormat ?? null}
            onChange={key => {
              if (key !== null) {
                this.onTimeFormatChanged(String(key))
              }
            }}
          >
            <Label>时间格式</Label>
            <Select.Trigger>
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                {timeFormats.map(({ pattern, example }) => (
                  <ListBox.Item
                    key={pattern}
                    id={String(pattern)}
                    textValue={[example, '(', pattern, ')']
                      .filter(Boolean)
                      .join('')}
                  >
                    {example} ({pattern})
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
        </div>

        <Select
          className="select-component"
          value={numberFormatToKey(this.props.selectedNumberFormat) ?? null}
          onChange={key => {
            if (key !== null) {
              this.onNumberFormatChanged(String(key))
            }
          }}
        >
          <Label>数字格式</Label>
          <Select.Trigger>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              {numberFormats.map(format => (
                <ListBox.Item
                  key={numberFormatToKey(format)}
                  id={String(numberFormatToKey(format))}
                  textValue={String(formatNumber(1234567.89, format))}
                >
                  {formatNumber(1234567.89, format)}
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
        </Select>

        <Checkbox
          className="checkbox-component prefer-absolute-dates"
          isSelected={this.props.preferAbsoluteDates}
          onChange={this.onPreferAbsoluteDatesChanged}
          onDoubleClick={event => event.stopPropagation()}
        >
          <Checkbox.Content>
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Label>优先显示绝对日期</Label>
          </Checkbox.Content>
        </Checkbox>
      </div>
    )
  }

  private renderMiscellaneous() {
    const availableTabSizes: number[] = [1, 2, 3, 4, 5, 6, 8, 10, 12]

    return (
      <div className="appearance-section">
        <h2 id="miscellaneous-heading">其他</h2>

        <Select
          className="select-component"
          value={this.props.selectedTabSize.toString() ?? null}
          onChange={key => {
            if (key !== null) {
              this.onSelectedTabSizeChanged(String(key))
            }
          }}
        >
          <Label>差异视图制表符宽度</Label>
          <Select.Trigger>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              {availableTabSizes.map(n => (
                <ListBox.Item
                  key={n}
                  id={String(n)}
                  textValue={String(n === tabSizeDefault ? `${n}（默认）` : n)}
                >
                  {n === tabSizeDefault ? `${n}（默认）` : n}
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
        </Select>

        <Checkbox
          className="checkbox-component always-show-worktree-list"
          isSelected={this.props.alwaysShowWorktreeList}
          onChange={this.onAlwaysShowWorktreeListChanged}
          onDoubleClick={event => event.stopPropagation()}
        >
          <Checkbox.Content>
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Label>始终显示工作树列表</Label>
          </Checkbox.Content>
        </Checkbox>
      </div>
    )
  }

  public render() {
    return (
      <Modal.Body className="dialog-content">
        {this.renderFormatting()}
        {this.renderMiscellaneous()}
      </Modal.Body>
    )
  }
}

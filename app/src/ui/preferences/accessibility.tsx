import { Checkbox } from '../lib/antd-ui/checkbox'
import { Label } from '../lib/antd-ui/label'
import { controlAttributes } from '../lib/aria-types'
import { Modal } from '../lib/antd-ui/modal'
import * as React from 'react'

interface IAccessibilityPreferencesProps {
  readonly underlineLinks: boolean
  readonly onUnderlineLinksChanged: (value: boolean) => void

  readonly showDiffCheckMarks: boolean
  readonly onShowDiffCheckMarksChanged: (value: boolean) => void
}

export class Accessibility extends React.Component<
  IAccessibilityPreferencesProps,
  {}
> {
  public constructor(props: IAccessibilityPreferencesProps) {
    super(props)
  }

  public render() {
    return (
      <Modal.Body className="dialog-content">
        <div className="accessibility-section">
          <h2>辅助功能</h2>
          <Checkbox
            className="checkbox-component"
            isSelected={this.props.underlineLinks}
            onChange={this.onUnderlineLinksChanged}
            onDoubleClick={event => event.stopPropagation()}
            {...controlAttributes({
              describedby: 'underline-setting-description',
            })}
          >
            <Checkbox.Content>
              <Checkbox.Control>
                <Checkbox.Indicator />
              </Checkbox.Control>
              <Label>为链接添加下划线</Label>
            </Checkbox.Content>
          </Checkbox>
          <p
            id="underline-setting-description"
            className="settings-description"
          >
            启用后，GitHub Desktop
            会为提交说明、评论和其他文本字段中的链接添加下划线，方便识别。
            {this.renderExampleLink()}
          </p>

          <Checkbox
            className="checkbox-component"
            isSelected={this.props.showDiffCheckMarks}
            onChange={this.onShowDiffCheckMarksChanged}
            onDoubleClick={event => event.stopPropagation()}
            {...controlAttributes({
              describedby: 'diff-checkmarks-setting-description',
            })}
          >
            <Checkbox.Content>
              <Checkbox.Control>
                <Checkbox.Indicator />
              </Checkbox.Control>
              <Label>在差异视图中显示勾选框</Label>
            </Checkbox.Content>
          </Checkbox>
          <p
            id="diff-checkmarks-setting-description"
            className="settings-description"
          >
            启用后，提交时会在差异视图的行号旁显示勾选框。关闭后，行号控件会变得不那么醒目。
          </p>
        </div>
      </Modal.Body>
    )
  }

  private renderExampleLink() {
    // The example link is rendered with inline style to override the global
    // underline setting since this is a non-interactive visual preview.
    const style = {
      textDecoration: this.props.underlineLinks ? 'underline' : 'none',
    }

    return (
      <span className="link-button-component example-link" style={style}>
        这是示例链接
      </span>
    )
  }

  private onUnderlineLinksChanged = (checked: boolean) => {
    this.props.onUnderlineLinksChanged(checked)
  }

  private onShowDiffCheckMarksChanged = (checked: boolean) => {
    this.props.onShowDiffCheckMarksChanged(checked)
  }
}

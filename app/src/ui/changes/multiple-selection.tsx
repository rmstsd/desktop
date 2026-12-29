import { Surface } from '../lib/antd-ui/surface'
import * as React from 'react'
import { encodePathAsUrl } from '../../lib/path'

const BlankSlateImage = encodePathAsUrl(
  __dirname,
  'static/multiple-files-selected.svg'
)

interface IMultipleSelectionProps {
  /** Called when the user chooses to open the repository. */
  readonly count: number
}
/** The component to display when there are no local changes. */
export class MultipleSelection extends React.Component<
  IMultipleSelectionProps,
  {}
> {
  public render() {
    return (
      <Surface
        className="panel blankslate selected-files-overview"
        id="no-changes"
      >
        <img src={BlankSlateImage} className="blankslate-image" alt="" />
        <div className="selected-files-count">已选择 {this.props.count} 个文件</div>
      </Surface>
    )
  }
}

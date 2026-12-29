import { Surface } from '../../lib/antd-ui/surface'
import * as React from 'react'

import { Image } from '../../../models/diff'
import { ImageContainer } from './image-container'

interface INewImageDiffProps {
  readonly current: Image
}

/** A component to render when a new image has been added to the repository */
export class NewImageDiff extends React.Component<INewImageDiffProps, {}> {
  public render() {
    return (
      <Surface className="panel image new-image-diff" id="diff">
        <div className="image-diff-current">
          <div className="image-diff-header">已新增</div>
          <ImageContainer image={this.props.current} />
        </div>
      </Surface>
    )
  }
}

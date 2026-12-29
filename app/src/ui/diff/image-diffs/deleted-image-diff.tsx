import { Surface } from '../../lib/antd-ui/surface'
import * as React from 'react'

import { Image } from '../../../models/diff'
import { ImageContainer } from './image-container'

interface IDeletedImageDiffProps {
  readonly previous: Image
}

/** A component to render when the file has been deleted from the repository */
export class DeletedImageDiff extends React.Component<
  IDeletedImageDiffProps,
  {}
> {
  public render() {
    return (
      <Surface className="panel image deleted-image-diff" id="diff">
        <div className="image-diff-previous">
          <div className="image-diff-header">已删除</div>
          <ImageContainer image={this.props.previous} />
        </div>
      </Surface>
    )
  }
}

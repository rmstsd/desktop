import { Progress, Tooltip } from 'antd'
import * as React from 'react'

import { CloningRepository } from '../models/cloning-repository'
import { ICloneProgress } from '../models/progress'
import { Octicon } from './octicons'
import * as octicons from './octicons/octicons.generated'
import { UiView } from './ui-view'

interface ICloningRepositoryProps {
  readonly repository: CloningRepository
  readonly progress: ICloneProgress
}

/** The component for displaying a cloning repository's progress. */
export class CloningRepositoryView extends React.Component<
  ICloningRepositoryProps,
  {}
> {
  public render() {
    /* The progress element won't take null for an answer.
     * Only way to get it to be indeterminate is by using undefined */
    const progressValue = this.props.progress.value || undefined

    return (
      <UiView className="clone-progress-view" id="cloning-repository-view">
        <div className="title-container clone-progress-header">
          <Octicon symbol={octicons.desktopDownload} />
          <div className="title">正在克隆 {this.props.repository.name}</div>
        </div>
        <Progress
          percent={progressValue == null ? 50 : progressValue * 100}
          showInfo={false}
          size="small"
          status={progressValue == null ? 'active' : 'normal'}
        />
        <Tooltip
          title={
            !this.props.progress.description ? null : (
              <div className="tooltip-content">
                {this.props.progress.description}
              </div>
            )
          }
          mouseEnterDelay={0.4}
        >
          <span role="presentation" tabIndex={-1} className="details">
            {this.props.progress.description}
          </span>
        </Tooltip>
      </UiView>
    )
  }
}

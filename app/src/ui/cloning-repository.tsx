import { Tooltip } from './lib/antd-ui/tooltip'
import { ProgressBar } from './lib/antd-ui/progress-bar'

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
        <ProgressBar
          value={progressValue}
          maxValue={1}
          isIndeterminate={progressValue == null}
        >
          <ProgressBar.Track>
            <ProgressBar.Fill />
          </ProgressBar.Track>
        </ProgressBar>
        <Tooltip delay={400} isDisabled={!this.props.progress.description}>
          <Tooltip.Trigger
            role="presentation"
            tabIndex={-1}
            className="details"
          >
            {this.props.progress.description}
          </Tooltip.Trigger>
          <Tooltip.Content>
            <div className="tooltip-content">
              {this.props.progress.description}
            </div>
          </Tooltip.Content>
        </Tooltip>
      </UiView>
    )
  }
}

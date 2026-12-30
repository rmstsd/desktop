import { Flex, Progress, Typography } from 'antd'
import { desktopToken as token } from '../../lib/antd-theme'
import { ModalHost } from '../../window/modal-host'

import * as React from 'react'
import { formatRebaseValue } from '../../../lib/rebase'
import { RichText } from '../../lib/rich-text'

import { Octicon } from '../../octicons'
import * as octicons from '../../octicons/octicons.generated'
import { IMultiCommitOperationProgress } from '../../../models/progress'

interface IProgressDialogProps {
  readonly operation: string
  readonly progress: IMultiCommitOperationProgress
}

export class ProgressDialog extends React.Component<IProgressDialogProps> {
  public render() {
    const { progress, operation } = this.props
    const { position, totalCommitCount, value, currentCommitSummary } = progress

    const progressValue = formatRebaseValue(value)
    return (
      <ModalHost id="multi-commit-progress" dismissDisabled>
        {({ headingId }) => (
          <>
            <Flex
              className="dialog-header"
              align="center"
              gap={token.marginXS}
              style={{ padding: `${token.paddingSM}px ${token.paddingLG}px` }}
            >
              <Typography.Title
                level={5}
                id={headingId}
                style={{ margin: 0, flex: 1 }}
              >
                正在{operation}…
              </Typography.Title>
            </Flex>

            <Flex
              vertical
              gap={token.marginSM}
              style={{
                padding: token.paddingLG,
                paddingTop: token.paddingXS,
                overflow: 'auto',
              }}
            >
              <div className="multi-commit-progress-content">
                <Progress
                  percent={progressValue * 100}
                  showInfo={false}
                  size="small"
                />

                <div className="details multi-commit-progress-details">
                  <div className="green-circle">
                    <Octicon symbol={octicons.check} />
                  </div>
                  <div className="summary">
                    <div className="message">
                      第 {position} 个提交，共 {totalCommitCount} 个
                    </div>
                    <div className="detail">
                      <RichText text={currentCommitSummary || ''} />
                    </div>
                  </div>
                </div>
              </div>
            </Flex>
          </>
        )}
      </ModalHost>
    )
  }
}

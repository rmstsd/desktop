import * as React from 'react'
import { Button, Flex, Form, Radio, Typography } from 'antd'
import { getStartPoint } from '../../lib/create-branch'
import { Branch, BranchType, StartPoint } from '../../models/branch'
import type { CommitOneLine } from '../../models/commit'
import type { GitHubRepository } from '../../models/github-repository'
import { PopupType } from '../../models/popup'
import { isRepositoryWithForkedGitHubRepository } from '../../models/repository'
import {
  TipState,
  IUnbornRepository,
  IDetachedHead,
  IValidBranch,
} from '../../models/tip'
import { ForkLabel } from '../forks/fork-label'
import { desktopToken as token } from '../lib/antd-theme'
import { BranchNameForm, IBranchNameDialogProps } from '../lib/branch-name-form'
import { openExternalLink } from '../lib/open-external-link'
import { startTimer } from '../lib/timing'
import { RepositorySettingsTab } from '../repository-settings/repository-settings'

interface ICreateBranchProps extends IBranchNameDialogProps {
  readonly targetCommit?: CommitOneLine
  readonly upstreamGitHubRepository: GitHubRepository | null
  readonly onBranchCreatedFromCommit?: () => void
  /** Custom flows such as cherry-pick also handle dismissing the popup. */
  readonly createBranch?: (
    name: string,
    startPoint: string | null,
    noTrack: boolean
  ) => void
  readonly tip: IUnbornRepository | IDetachedHead | IValidBranch
  readonly defaultBranch: Branch | null
  readonly upstreamDefaultBranch: Branch | null
  readonly initialName: string
  readonly okButtonText?: string
  readonly headerText?: string
}

/** Create a branch at the current tip, an explicit commit or the selected base. */
export function CreateBranch(props: ICreateBranchProps) {
  const { tip, targetCommit, defaultBranch, repository, dispatcher } = props
  const [preferred, setPreferred] = React.useState(StartPoint.CurrentBranch)
  const upstream = props.upstreamGitHubRepository && props.upstreamDefaultBranch
  const alternative = upstream ?? defaultBranch
  const alternativeKey = upstream
    ? StartPoint.UpstreamDefaultBranch
    : StartPoint.DefaultBranch
  const canChooseBase =
    !targetCommit &&
    tip.kind === TipState.Valid &&
    alternative !== null &&
    alternative.ref !== tip.branch.ref
  const selectedBase =
    canChooseBase && getStartPoint(props, preferred) === alternativeKey
      ? alternative
      : null

  const create = async (name: string) => {
    const startPoint = targetCommit?.sha ?? selectedBase?.ref ?? null
    const noTrack = selectedBase?.type === BranchType.Remote

    if (props.createBranch) {
      props.createBranch(name, startPoint, noTrack)
      return
    }

    const timer = startTimer('create branch', repository)
    const branch = await dispatcher.createBranch(
      repository,
      name,
      startPoint,
      noTrack
    )
    timer.done()
    props.onDismissed()
    if (branch !== undefined && targetCommit) {
      props.onBranchCreatedFromCommit?.()
    }
  }

  const showForkSettings = () => {
    dispatcher.showPopup({
      type: PopupType.RepositorySettings,
      repository,
      initialSelectedTab: RepositorySettingsTab.ForkSettings,
    })
  }

  const renderBase = () => {
    if (targetCommit) {
      return (
        <Typography.Text>
          新分支将基于提交「{targetCommit.summary}」（
          {targetCommit.sha.slice(0, 7)}）创建。
        </Typography.Text>
      )
    }
    if (tip.kind === TipState.Detached) {
      return (
        <Typography.Text>
          HEAD 处于分离状态，新分支将基于当前提交（{tip.currentSha.slice(0, 7)}
          ）创建。
        </Typography.Text>
      )
    }
    if (tip.kind === TipState.Unborn) {
      return null
    }

    return (
      <>
        {canChooseBase && alternative ? (
          <Form.Item label="选择新分支的起点" style={{ marginBottom: 0 }}>
            <Radio.Group
              value={selectedBase ? alternativeKey : StartPoint.CurrentBranch}
              onChange={event => setPreferred(event.target.value)}
            >
              <Flex
                className="create-branch-base-options"
                vertical={true}
                gap={token.marginXS}
              >
                <Radio value={alternativeKey}>{alternative.name}</Radio>
                <Radio value={StartPoint.CurrentBranch}>
                  {tip.branch.name}（当前分支）
                </Radio>
              </Flex>
            </Radio.Group>
          </Form.Item>
        ) : (
          <Typography.Text>
            新分支将基于当前分支{' '}
            <Typography.Text code={true}>{tip.branch.name}</Typography.Text>{' '}
            创建。
            {defaultBranch?.ref === tip.branch.ref && (
              <>
                当前分支也是此仓库的
                <Typography.Link
                  href="https://help.github.com/articles/setting-the-default-branch/"
                  onClick={openExternalLink}
                >
                  默认分支
                </Typography.Link>
                。
              </>
            )}
          </Typography.Text>
        )}
        {isRepositoryWithForkedGitHubRepository(repository) && (
          <Typography.Text type="secondary">
            默认分支的来源取决于
            <Button type="link" size="small" onClick={showForkSettings}>
              <ForkLabel />
              用途
            </Button>
            设置。
          </Typography.Text>
        )}
      </>
    )
  }

  return (
    <BranchNameForm
      {...props}
      title={props.headerText ?? '新建分支'}
      okButtonText={props.okButtonText ?? '创建分支'}
      onSubmit={create}
      unavailableReason={
        !targetCommit && tip.kind === TipState.Unborn
          ? '当前分支还没有提交，请先创建一次提交。'
          : undefined
      }
    >
      {renderBase()}
    </BranchNameForm>
  )
}

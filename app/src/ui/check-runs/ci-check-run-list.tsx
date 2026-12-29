import * as React from 'react'
import { Typography } from 'antd'
import { IAPIWorkflowJobStep } from '../../lib/api'
import {
  getCheckRunGroupNames,
  getCheckRunsGroupedByActionWorkflowNameAndEvent,
  IRefCheck,
  isFailure,
} from '../../lib/ci-checks/ci-checks'
import { desktopToken as token } from '../lib/antd-theme'
import { List } from '../lib/list'
import { CICheckRunListItem } from './ci-check-run-list-item'
import { CICheckRunStepListHeader } from './ci-check-run-step-list-header'
import { CICheckRunNoStepItem } from './ci-check-run-no-steps'
import {
  CICheckRunActionsJobStepListItem,
  jobStepHeight,
} from './ci-check-run-actions-job-step-item'

interface ICICheckRunListProps {
  /** List of check runs to display */
  readonly checkRuns: ReadonlyArray<IRefCheck>

  /** Whether check runs can be selected. Default: false */
  readonly selectable?: boolean

  /** Whether check runs can be expanded. Default: false */
  readonly notExpandable?: boolean

  /** Showing a condensed view */
  readonly isCondensedView?: boolean

  /** Whether the check run status has a tooltip */
  readonly hasStatusTooltip?: boolean

  /** Callback to opens check runs target url (maybe GitHub, maybe third party) */
  readonly onViewCheckDetails?: (checkRun: IRefCheck) => void

  /** Callback when a check run is clicked */
  readonly onCheckRunClick?: (checkRun: IRefCheck) => void

  /** Callback to open a job steps link on dotcom*/
  readonly onViewJobStep?: (
    checkRun: IRefCheck,
    step: IAPIWorkflowJobStep
  ) => void

  /** Callback to rerun a job*/
  readonly onRerunJob?: (checkRun: IRefCheck) => void
}

type CheckRow =
  | { readonly kind: 'group'; readonly title: string }
  | { readonly kind: 'check' | 'summary' | 'empty'; readonly check: IRefCheck }
  | {
      readonly kind: 'step'
      readonly check: IRefCheck
      readonly step: IAPIWorkflowJobStep
    }

/** Checks and expanded steps share one scroll position in the popover. */
export function CICheckRunList(props: ICICheckRunListProps) {
  const { checkRuns, isCondensedView, selectable, notExpandable } = props
  const [toggled, setToggled] = React.useState<number | null>()
  const [focused, setFocused] = React.useState<number>()
  const groups = React.useMemo(
    () => getCheckRunsGroupedByActionWorkflowNameAndEvent(checkRuns),
    [checkRuns]
  )

  // Only auto-open the first failed job until the user makes a choice.
  const { rows, expanded, firstFailure } = React.useMemo(() => {
    const names = getCheckRunGroupNames(groups)
    const grouped =
      names.length > 1 || (!isCondensedView && names[0] !== 'Other')
    // The two-pane dialog initially shows the first failing check in API order.
    const initialCheck = selectable
      ? (checkRuns.find(isFailure) ?? checkRuns[0])
      : undefined
    const rows: CheckRow[] = []
    let expanded = -1
    let firstFailure = -1
    for (const name of names) {
      if (grouped) {
        const title =
          name === 'Other'
            ? '其他'
            : name === 'Code scanning results'
              ? '代码扫描结果'
              : name
        rows.push({ kind: 'group', title })
      }

      const checks = grouped ? (groups.get(name) ?? []) : checkRuns
      for (const check of checks) {
        rows.push({ kind: 'check', check })
        const open =
          toggled !== undefined
            ? toggled === check.id
            : selectable
              ? initialCheck === check
              : isFailure(check) && check.actionJobSteps !== undefined
        if (notExpandable || !open || expanded !== -1) {
          continue
        }

        expanded = rows.length - 1
        if (selectable) {
          continue
        }

        if (check.actionJobSteps === undefined) {
          rows.push({ kind: 'empty', check })
          continue
        }

        rows.push({ kind: 'summary', check })
        for (const step of check.actionJobSteps) {
          if (firstFailure === -1 && isFailure(step)) {
            firstFailure = rows.length
          }
          rows.push({ kind: 'step', check, step })
        }
      }
    }
    return { rows, expanded, firstFailure }
  }, [checkRuns, groups, isCondensedView, notExpandable, selectable, toggled])

  function height(row: CheckRow) {
    switch (row.kind) {
      case 'group':
        return token.controlHeight
      case 'check':
        return isCondensedView
          ? token.controlHeight
          : token.controlHeightLG + token.paddingSM
      case 'step':
        return jobStepHeight
      case 'summary':
        return token.controlHeightLG
      case 'empty':
        return token.controlHeight * 5
    }
  }

  function activate(row: CheckRow) {
    if (row.kind === 'check' && !notExpandable) {
      const collapse = !selectable && rows[expanded] === row
      setToggled(collapse ? null : row.check.id)
      props.onCheckRunClick?.(row.check)
    }
  }

  function renderRow(index: number) {
    const row = rows[index]
    switch (row.kind) {
      case 'group':
        return (
          <Typography.Text
            className="ci-check-run-list-group-header"
            strong
            ellipsis={{ tooltip: row.title }}
            style={{ width: '100%', backgroundColor: token.colorBgLayout }}
          >
            {row.title}
          </Typography.Text>
        )
      case 'check':
        return (
          <CICheckRunListItem
            checkRun={row.check}
            selectable={selectable}
            selected={selectable === true && expanded === index}
            isCheckRunExpanded={!selectable && expanded === index}
            notExpandable={notExpandable}
            isCondensedView={isCondensedView}
            hasStatusTooltip={props.hasStatusTooltip}
          />
        )
      case 'step':
        return (
          <CICheckRunActionsJobStepListItem
            step={row.step}
            onViewJobStepExternally={step =>
              props.onViewJobStep?.(row.check, step)
            }
          />
        )
      case 'summary':
        return (
          <div
            className="ci-job-summary"
            style={{ width: '100%', paddingInline: token.paddingSM }}
          >
            <CICheckRunStepListHeader
              checkRun={row.check}
              onRerunJob={props.onRerunJob}
              onViewCheckExternally={() =>
                props.onViewCheckDetails?.(row.check)
              }
            />
          </div>
        )
      case 'empty':
        return (
          <CICheckRunNoStepItem
            onViewCheckExternally={() => props.onViewCheckDetails?.(row.check)}
          />
        )
    }
  }

  const selected =
    !selectable &&
    focused !== undefined &&
    focused < rows.length &&
    rows[focused].kind !== 'group'
      ? focused
      : expanded
  const reveal = firstFailure >= 0 ? firstFailure : expanded
  const contentHeight = rows.reduce((sum, row) => sum + height(row), 0)

  return (
    <div
      className="ci-check-run-list"
      style={{
        height: selectable ? '100%' : contentHeight,
        maxHeight: notExpandable ? token.controlHeight * 9 : '55vh',
        overflow: 'hidden',
        minWidth: 0,
      }}
    >
      <List
        role={selectable ? 'listbox' : 'list'}
        rowCount={rows.length}
        rowHeight={({ index }) => height(rows[index])}
        rowRenderer={renderRow}
        canSelectRow={index => rows[index].kind !== 'group'}
        selectedRows={selected < 0 ? [] : [selected]}
        scrollToRow={reveal < 0 ? undefined : reveal}
        onRowFocus={setFocused}
        onSelectedRowChanged={(index, source) => {
          setFocused(index)
          if (selectable && source.kind === 'keyboard') {
            activate(rows[index])
          }
        }}
        onRowClick={(index, source) => {
          const row = rows[index]
          if (row.kind === 'step' && source.kind === 'keyboard') {
            props.onViewJobStep?.(row.check, row.step)
          } else if (row.kind === 'empty' && source.kind === 'keyboard') {
            props.onViewCheckDetails?.(row.check)
          } else {
            activate(row)
          }
        }}
      />
    </div>
  )
}

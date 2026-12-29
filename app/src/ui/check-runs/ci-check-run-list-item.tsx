import * as React from 'react'
import { Flex, Typography } from 'antd'
import classNames from 'classnames'
import {
  getCheckRunConclusionAdjective,
  IRefCheck,
} from '../../lib/ci-checks/ci-checks'
import { desktopToken as token } from '../lib/antd-theme'
import { Octicon } from '../octicons'
import { getClassNameForCheck, getSymbolForCheck } from '../branches/ci-status'
import { chevronDown, chevronUp } from '../octicons/octicons.generated'

interface ICICheckRunListItemProps {
  readonly checkRun: IRefCheck
  readonly isCheckRunExpanded: boolean
  readonly selectable?: boolean
  readonly selected: boolean
  readonly notExpandable?: boolean
  readonly isCondensedView?: boolean
  readonly hasStatusTooltip?: boolean
}

/** Activation is handled by the virtual row for both mouse and keyboard. */
export function CICheckRunListItem({
  checkRun,
  selected,
  selectable,
  notExpandable,
  isCheckRunExpanded,
  isCondensedView,
  hasStatusTooltip,
}: ICICheckRunListItemProps) {
  return (
    <Flex
      className={classNames('ci-check-list-item', {
        selected,
        condensed: isCondensedView,
      })}
      align="center"
      gap={token.marginXS}
      style={{
        height: '100%',
        paddingInline: token.paddingSM,
        backgroundColor: selected ? token.colorPrimaryBg : undefined,
        cursor: notExpandable ? undefined : 'pointer',
      }}
    >
      <Octicon
        className={`ci-status ci-status-${getClassNameForCheck(checkRun)}`}
        symbol={getSymbolForCheck(checkRun)}
        title={
          hasStatusTooltip
            ? getCheckRunConclusionAdjective(checkRun.conclusion)
            : undefined
        }
      />
      <Flex
        className="ci-check-details"
        vertical
        style={{ minWidth: 0, flex: 1 }}
      >
        <Typography.Text
          id={`check-run-header-${checkRun.id}`}
          className="ci-check-name"
          ellipsis={{ tooltip: checkRun.name }}
        >
          {checkRun.name}
        </Typography.Text>
        {!isCondensedView && checkRun.description && (
          <Typography.Text
            type="secondary"
            ellipsis={{ tooltip: checkRun.description }}
          >
            {checkRun.description}
          </Typography.Text>
        )}
      </Flex>
      {!selectable && !notExpandable && (
        <Octicon symbol={isCheckRunExpanded ? chevronUp : chevronDown} />
      )}
    </Flex>
  )
}

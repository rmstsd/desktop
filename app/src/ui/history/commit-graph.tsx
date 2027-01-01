/**
 * 提交历史的提交关系图基于 VS Code 的开源实现。
 *
 * Copyright (c) Microsoft Corporation.
 * 源码：https://github.com/microsoft/vscode/blob/main/src/vs/workbench/contrib/scm/browser/scmHistory.ts
 * 许可：https://github.com/microsoft/vscode/blob/main/LICENSE.txt （MIT License）
 *
 * 布局（泳道计算）对应 `toISCMHistoryItemViewModelArray`，单行绘制对应
 * `renderSCMHistoryItemGraph`，拆成按行渲染以适配桌面端的虚拟列表。
 */
import * as React from 'react'
import { Commit } from '../../models/commit'
import { desktopToken as token } from '../lib/antd-theme'

/** 泳道宽度（像素），与 VS Code 一致 */
export const SWIMLANE_WIDTH = 11

/** 相邻泳道之间的曲线半径 */
const SWIMLANE_CURVE_RADIUS = 5
/** 提交节点的半径 */
const CIRCLE_RADIUS = 4
const CIRCLE_STROKE_WIDTH = 2

/**
 * VS Code `scmGraph.foreground1..5` 配色，在浅色背景上略微加深，
 * 保证泳道线条对背景的对比度不低于 3:1。
 */
const laneColors = ['#B26A00', '#DC267F', '#994F00', '#1F7A73', '#8B4DE0']

export interface ICommitGraphNode {
  readonly id: string
  readonly color: string
  readonly incoming: boolean
}

export interface ICommitGraphRow {
  readonly sha: string
  readonly parentSHAs: ReadonlyArray<string>
  readonly kind: 'HEAD' | 'node'
  readonly incoming: boolean
  readonly inputSwimlanes: ReadonlyArray<ICommitGraphNode>
  readonly outputSwimlanes: ReadonlyArray<ICommitGraphNode>
}

function nextColor(index: number) {
  return laneColors[index % laneColors.length]
}

/**
 * 计算每一行提交的输入/输出泳道。
 *
 * 与 VS Code 的差异只有两点：提交用 SHA 作为节点 id；对比（闭合区间）视图下
 * 不在本次历史里的父提交不会新开泳道。
 */
export function layoutCommitGraph(
  shas: ReadonlyArray<string>,
  lookup: ReadonlyMap<string, Pick<Commit, 'parentSHAs'>>,
  mainTip?: string,
  isComparison = false,
  incomingSHAs?: ReadonlySet<string>
) {
  let colorIndex = -1
  const rows: ICommitGraphRow[] = []
  const range = isComparison ? new Set(shas) : undefined

  for (const sha of shas) {
    const parentSHAs = (lookup.get(sha)?.parentSHAs ?? []).filter(
      parent => range === undefined || range.has(parent)
    )
    const kind = sha === mainTip ? 'HEAD' : 'node'
    // 连线继承起点的远程状态，保留泳道原色供本地历史继续使用。
    const incoming = incomingSHAs?.has(sha) ?? false
    const inputSwimlanes = (rows.at(-1)?.outputSwimlanes ?? []).map(node => ({
      ...node,
    }))
    const outputSwimlanes: ICommitGraphNode[] = []
    let firstParentAdded = false

    // 第一个父提交继承当前提交所在的泳道
    if (parentSHAs.length > 0) {
      for (const node of inputSwimlanes) {
        if (node.id === sha) {
          if (!firstParentAdded) {
            outputSwimlanes.push({
              id: parentSHAs[0],
              color: node.color,
              incoming,
            })
            firstParentAdded = true
          }
          continue
        }

        outputSwimlanes.push({ ...node })
      }
    }

    // 其余的父提交（合并提交）新开泳道
    for (let i = firstParentAdded ? 1 : 0; i < parentSHAs.length; i++) {
      let color: string | undefined

      if (i > 0) {
        color = outputSwimlanes.find(node => node.id === parentSHAs[i])?.color
      }

      if (color === undefined) {
        colorIndex = (colorIndex + 1) % laneColors.length
        color = nextColor(colorIndex)
      }

      outputSwimlanes.push({ id: parentSHAs[i], color, incoming })
    }

    rows.push({
      sha,
      parentSHAs,
      kind,
      incoming,
      inputSwimlanes,
      outputSwimlanes,
    })
  }

  return { rows }
}

function findLastIndex(nodes: ReadonlyArray<ICommitGraphNode>, id: string) {
  for (let i = nodes.length - 1; i >= 0; i--) {
    if (nodes[i].id === id) {
      return i
    }
  }

  return -1
}

function lineColor(node: ICommitGraphNode) {
  return node.incoming ? token.colorInfo : node.color
}

interface ICommitGraphProps {
  readonly row: ICommitGraphRow
  readonly height: number
}

/** Each virtualized row draws its own slice of the graph. */
export function CommitGraph({ row, height }: ICommitGraphProps) {
  const W = SWIMLANE_WIDTH
  const H = height
  const half = H / 2
  const { inputSwimlanes, outputSwimlanes, parentSHAs, sha, kind } = row

  const elements: React.ReactElement[] = []
  let key = 0

  const path = (d: string, color: string) => (
    <path
      key={key++}
      d={d}
      fill="none"
      stroke={color}
      strokeWidth={1}
      strokeLinecap="round"
    />
  )

  const verticalLine = (x: number, y1: number, y2: number, color: string) =>
    path(`M ${x} ${y1} V ${y2}`, color)

  // Find the history item in the input swimlanes
  const inputIndex = inputSwimlanes.findIndex(node => node.id === sha)

  // Circle index - use the input swimlane index if present, otherwise add it to the end
  const circleIndex = inputIndex !== -1 ? inputIndex : inputSwimlanes.length

  // Circle color - use the output swimlane color if present, otherwise the input swimlane color
  const circleColor = row.incoming
    ? token.colorInfo
    : outputSwimlanes[circleIndex]?.color ??
      inputSwimlanes[circleIndex]?.color ??
      laneColors[0]

  let outputSwimlaneIndex = 0
  for (let index = 0; index < inputSwimlanes.length; index++) {
    const color = lineColor(inputSwimlanes[index])

    if (inputSwimlanes[index].id === sha) {
      // Base commit
      if (index !== circleIndex) {
        elements.push(
          path(
            `M ${W * (index + 1)} 0 A ${W} ${W} 0 0 1 ${W * index} ${W} H ${
              W * (circleIndex + 1)
            }`,
            color
          )
        )
      } else {
        outputSwimlaneIndex++
      }
    } else if (
      outputSwimlaneIndex < outputSwimlanes.length &&
      inputSwimlanes[index].id === outputSwimlanes[outputSwimlaneIndex].id
    ) {
      if (index === outputSwimlaneIndex) {
        // 直线贯穿整行
        elements.push(verticalLine(W * (index + 1), 0, H, color))
      } else {
        // 从左侧泳道弯折到目标泳道
        elements.push(
          path(
            `M ${W * (index + 1)} 0 V ${
              half - SWIMLANE_CURVE_RADIUS
            } A ${SWIMLANE_CURVE_RADIUS} ${SWIMLANE_CURVE_RADIUS} 0 0 1 ${
              W * (index + 1) - SWIMLANE_CURVE_RADIUS
            } ${half} H ${
              W * (outputSwimlaneIndex + 1) + SWIMLANE_CURVE_RADIUS
            } A ${SWIMLANE_CURVE_RADIUS} ${SWIMLANE_CURVE_RADIUS} 0 0 0 ${
              W * (outputSwimlaneIndex + 1)
            } ${half + SWIMLANE_CURVE_RADIUS} V ${H}`,
            color
          )
        )
      }

      outputSwimlaneIndex++
    }
  }

  // Add remaining parent(s)
  for (let i = 1; i < parentSHAs.length; i++) {
    const parentOutputIndex = findLastIndex(outputSwimlanes, parentSHAs[i])
    if (parentOutputIndex === -1) {
      continue
    }

    elements.push(
      path(
        `M ${W * parentOutputIndex} ${half} A ${W} ${W} 0 0 1 ${
          W * (parentOutputIndex + 1)
        } ${H} M ${W * parentOutputIndex} ${half} H ${W * (circleIndex + 1)}`,
        lineColor(outputSwimlanes[parentOutputIndex])
      )
    )
  }

  // 进入节点的竖线
  if (inputIndex !== -1) {
    elements.push(
      verticalLine(
        W * (circleIndex + 1),
        0,
        half,
        lineColor(inputSwimlanes[inputIndex])
      )
    )
  }

  // 离开节点的竖线
  if (parentSHAs.length > 0) {
    elements.push(verticalLine(W * (circleIndex + 1), half, H, circleColor))
  }

  // 提交节点
  const cx = W * (circleIndex + 1)
  if (kind === 'HEAD') {
    // HEAD：外环 + 内圈镂空
    elements.push(
      <circle
        key={key++}
        cx={cx}
        cy={half}
        r={CIRCLE_RADIUS + 3}
        fill={circleColor}
        strokeWidth={CIRCLE_STROKE_WIDTH}
      />
    )
    elements.push(
      <circle
        key={key++}
        cx={cx}
        cy={half}
        r={CIRCLE_STROKE_WIDTH}
        fill="var(--ant-color-bg-container)"
        strokeWidth={CIRCLE_RADIUS}
      />
    )
  } else if (parentSHAs.length > 1) {
    // 合并提交：双环
    elements.push(
      <circle
        key={key++}
        cx={cx}
        cy={half}
        r={CIRCLE_RADIUS + 2}
        fill={circleColor}
        strokeWidth={CIRCLE_STROKE_WIDTH}
      />
    )
    elements.push(
      <circle
        key={key++}
        cx={cx}
        cy={half}
        r={CIRCLE_RADIUS - 1}
        fill={circleColor}
        strokeWidth={CIRCLE_STROKE_WIDTH}
      />
    )
  } else {
    elements.push(
      <circle
        key={key++}
        cx={cx}
        cy={half}
        r={CIRCLE_RADIUS + 1}
        fill={circleColor}
        strokeWidth={CIRCLE_STROKE_WIDTH}
      />
    )
  }

  // 与 VS Code 相同：每行按自身泳道数定宽，避免行尾留出多余空白
  const laneCount = Math.max(
    inputSwimlanes.length,
    outputSwimlanes.length,
    1
  )

  return (
    <svg
      className="commit-graph"
      role="presentation"
      width={SWIMLANE_WIDTH * (laneCount + 1)}
      height={height}
    >
      {elements}
    </svg>
  )
}

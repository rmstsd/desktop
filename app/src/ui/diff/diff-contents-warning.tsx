import { Link } from '../lib/antd-ui/link'
import { openExternalLink } from '../lib/open-external-link'
import React from 'react'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'

import { ITextDiff, LineEndingsChange } from '../../models/diff'

enum DiffContentsWarningType {
  UnicodeBidiCharacters,
  LineEndingsChange,
}

type DiffContentsWarningItem =
  | {
      readonly type: DiffContentsWarningType.UnicodeBidiCharacters
    }
  | {
      readonly type: DiffContentsWarningType.LineEndingsChange
      readonly lineEndingsChange: LineEndingsChange
    }

interface IDiffContentsWarningProps {
  readonly diff: ITextDiff
}

export class DiffContentsWarning extends React.Component<IDiffContentsWarningProps> {
  public render() {
    const items = this.getTextDiffWarningItems()

    if (items.length === 0) {
      return null
    }

    return (
      <div className="diff-contents-warning-container">
        {items.map((item, i) => (
          <div className="diff-contents-warning" key={i}>
            <Octicon symbol={octicons.alert} />
            {this.getWarningMessageForItem(item)}
          </div>
        ))}
      </div>
    )
  }

  private getTextDiffWarningItems(): ReadonlyArray<DiffContentsWarningItem> {
    const items = new Array<DiffContentsWarningItem>()
    const { diff } = this.props

    if (diff.hasHiddenBidiChars) {
      items.push({
        type: DiffContentsWarningType.UnicodeBidiCharacters,
      })
    }

    if (diff.lineEndingsChange) {
      items.push({
        type: DiffContentsWarningType.LineEndingsChange,
        lineEndingsChange: diff.lineEndingsChange,
      })
    }

    return items
  }

  private getWarningMessageForItem(item: DiffContentsWarningItem) {
    switch (item.type) {
      case DiffContentsWarningType.UnicodeBidiCharacters:
        return (
          <>
            此差异包含双向 Unicode
            文本，其显示效果可能与下方内容不同，也可能以不同方式编译。请使用能够显示隐藏
            Unicode 字符的编辑器打开文件进行检查。{' '}
            <Link
              href="https://github.co/hiddenchars"
              className="link-button-component"
              onClick={openExternalLink}
            >
              详细了解双向 Unicode 字符
            </Link>
          </>
        )

      case DiffContentsWarningType.LineEndingsChange:
        const { lineEndingsChange } = item
        return (
          <>
            此文件使用“{lineEndingsChange.from}”换行符，但{' '}
            <Link
              href="https://docs.github.com/get-started/git-basics/configuring-git-to-handle-line-endings"
              className="link-button-component"
              onClick={openExternalLink}
            >
              Git 已配置为转换换行符
            </Link>{' '}
            下次检出文件时会转换为“{lineEndingsChange.to}”。
          </>
        )
    }
  }
}

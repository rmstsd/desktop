import { Button, Spin } from 'antd'
import * as React from 'react'

import { assertNever } from '../../lib/fatal-error'
import { encodePathAsUrl } from '../../lib/path'

import { Repository } from '../../models/repository'
import {
  CommittedFileChange,
  WorkingDirectoryFileChange,
  AppFileStatusKind,
  isManualConflict,
  isConflictedFileStatus,
} from '../../models/status'
import {
  DiffSelection,
  DiffType,
  IDiff,
  IImageDiff,
  ITextDiff,
  ImageDiffType,
  ISubmoduleDiff,
} from '../../models/diff'

import {
  NewImageDiff,
  ModifiedImageDiff,
  DeletedImageDiff,
} from './image-diffs'
import { BinaryFile } from './binary-file'
import { IFileContents } from './syntax-highlighting'
import { SubmoduleDiff } from './submodule-diff'
import { Octicon } from '../octicons'
import * as OcticonSymbol from '../octicons/octicons.generated'

const MonacoDiff = React.lazy(async () => {
  const { MonacoDiff } = await import('./monaco-diff')
  return { default: MonacoDiff }
})

// image used when no diff is displayed
const NoDiffImage = encodePathAsUrl(__dirname, 'static/ufo-alert.svg')

type ChangedFile = WorkingDirectoryFileChange | CommittedFileChange

/** The props for the Diff component. */
interface IDiffProps {
  readonly repository: Repository

  /**
   * Whether the diff is readonly, e.g., displaying a historical diff, or the
   * diff's lines can be selected, e.g., displaying a change in the working
   * directory.
   */
  readonly readOnly: boolean

  /** The file whose diff should be displayed. */
  readonly file: ChangedFile

  /** Called when the includedness of lines or a range of lines has changed. */
  readonly onIncludeChanged?: (diffSelection: DiffSelection) => void

  /** The diff that should be rendered */
  readonly diff: IDiff

  /** Whether the currently displayed diff is stale while another loads. */
  readonly isLoadingDiff: boolean

  /**
   * Contents of the old and new files related to the current text diff.
   */
  readonly fileContents: IFileContents | null

  /** The type of image diff to display. */
  readonly imageDiffType: ImageDiffType

  /** Hiding whitespace in diff. */
  readonly hideWhitespaceInDiff: boolean

  /** Whether we should display side by side diffs. */
  readonly showSideBySideDiff: boolean

  /** Whether or not to show the diff check marks indicating inclusion in a commit */
  readonly showDiffCheckMarks: boolean

  /** Called when the user requests to open a submodule. */
  readonly onOpenSubmodule?: (fullPath: string) => void

  /**
   * Called when the user is viewing an image diff and requests
   * to change the diff presentation mode.
   */
  readonly onChangeImageDiffType: (type: ImageDiffType) => void

  /*
   * Called when the user wants to discard a selection of the diff.
   * Only applicable when readOnly is false.
   */
  readonly onDiscardChanges?: (
    diff: ITextDiff,
    diffSelection: DiffSelection
  ) => void
}

interface IDiffState {
  readonly expandedDiff: ITextDiff | null
}

/** A component which renders a diff for a file. */
export class Diff extends React.Component<IDiffProps, IDiffState> {
  public state: IDiffState = { expandedDiff: null }

  public static getDerivedStateFromProps(
    { diff }: IDiffProps,
    state: IDiffState
  ) {
    // Showing a large file is a per-diff choice. Release the previous patch on switch.
    if (
      state.expandedDiff &&
      (diff.kind !== DiffType.LargeText ||
        diff.hunks !== state.expandedDiff.hunks)
    ) {
      return { expandedDiff: null }
    }
    return null
  }

  public render() {
    const diff = this.props.diff

    switch (diff.kind) {
      case DiffType.Text:
        return this.renderText(diff)
      case DiffType.Binary:
        return this.renderBinaryFile()
      case DiffType.Submodule:
        return this.renderSubmoduleDiff(diff)
      case DiffType.Image:
        return this.renderImage(diff)
      case DiffType.LargeText: {
        return this.state.expandedDiff
          ? this.renderTextDiff(this.state.expandedDiff)
          : this.renderLargeTextDiff()
      }
      case DiffType.Unrenderable:
        return this.renderUnrenderableDiff()
      default:
        return assertNever(diff, `Unsupported diff type: ${diff}`)
    }
  }

  private renderImage(imageDiff: IImageDiff) {
    if (imageDiff.current && imageDiff.previous) {
      return (
        <ModifiedImageDiff
          onChangeDiffType={this.props.onChangeImageDiffType}
          diffType={this.props.imageDiffType}
          current={imageDiff.current}
          previous={imageDiff.previous}
        />
      )
    }

    if (
      imageDiff.current &&
      (this.props.file.status.kind === AppFileStatusKind.New ||
        this.props.file.status.kind === AppFileStatusKind.Untracked)
    ) {
      return <NewImageDiff current={imageDiff.current} />
    }

    if (
      imageDiff.previous &&
      this.props.file.status.kind === AppFileStatusKind.Deleted
    ) {
      return <DeletedImageDiff previous={imageDiff.previous} />
    }

    return null
  }

  private renderLargeTextDiff() {
    return (
      <div className="content-surface panel empty large-diff large-diff-prompt">
        <img src={NoDiffImage} className="blankslate-image" alt="" />
        <div className="description">
          <p>差异内容过多，默认不显示。</p>
          <p>你可以尝试显示差异，但可能会影响性能。</p>
        </div>
        <Button className="button-component" onClick={this.showLargeDiff}>
          显示差异
        </Button>
      </div>
    )
  }

  private renderUnrenderableDiff() {
    return (
      <div className="content-surface panel empty large-diff unrenderable-diff">
        <img src={NoDiffImage} alt="" />
        <p>差异内容过多，无法显示。</p>
      </div>
    )
  }

  private renderText(diff: ITextDiff) {
    if (diff.hunks.length === 0) {
      if (
        this.props.file.status.kind === AppFileStatusKind.New ||
        this.props.file.status.kind === AppFileStatusKind.Untracked
      ) {
        return (
          <div className="content-surface panel empty empty-file-diff">
            此文件为空
          </div>
        )
      }

      if (this.props.file.status.kind === AppFileStatusKind.Renamed) {
        // Check if it was changed too
        if (this.props.file.status.renameIncludesModifications) {
          return (
            <div className="content-surface panel renamed renamed-file-diff">
              <Octicon symbol={OcticonSymbol.alert} />
              此文件已重命名，内容也有更改。
            </div>
          )
        }
        return (
          <div className="content-surface panel renamed renamed-file-diff">
            此文件已重命名，内容未更改。
          </div>
        )
      }

      if (
        isConflictedFileStatus(this.props.file.status) &&
        isManualConflict(this.props.file.status)
      ) {
        return (
          <div className="content-surface panel empty manual-conflict-diff">
            此文件存在冲突，请在命令行中解决。
          </div>
        )
      }

      if (this.props.hideWhitespaceInDiff) {
        return (
          <div className="content-surface panel empty whitespace-only-diff">
            仅空白字符有更改
          </div>
        )
      }

      return (
        <div className="content-surface panel empty unchanged-file-diff">
          文件内容未更改
        </div>
      )
    }

    return this.renderTextDiff(diff)
  }

  private renderSubmoduleDiff(diff: ISubmoduleDiff) {
    return (
      <SubmoduleDiff
        onOpenSubmodule={this.props.onOpenSubmodule}
        diff={diff}
        readOnly={this.props.readOnly}
      />
    )
  }

  private renderBinaryFile() {
    return (
      <BinaryFile
        path={this.props.file.path}
        repository={this.props.repository}
        disabled={this.props.isLoadingDiff}
      />
    )
  }

  private renderTextDiff(diff: ITextDiff) {
    return (
      <React.Suspense fallback={<Spin size="small" />}>
        <MonacoDiff
          readOnly={this.props.readOnly}
          isLoadingDiff={this.props.isLoadingDiff}
          file={this.props.file}
          diff={diff}
          fileContents={this.props.fileContents}
          hideWhitespaceInDiff={this.props.hideWhitespaceInDiff}
          showSideBySideDiff={this.props.showSideBySideDiff}
          onIncludeChanged={this.props.onIncludeChanged}
          onDiscardChanges={this.props.onDiscardChanges}
          showDiffCheckMarks={this.props.showDiffCheckMarks}
        />
      </React.Suspense>
    )
  }

  private showLargeDiff = () => {
    const { diff } = this.props
    if (diff.kind === DiffType.LargeText) {
      this.setState({ expandedDiff: { ...diff, kind: DiffType.Text } })
    }
  }
}

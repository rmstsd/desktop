import { Spin } from 'antd'
import * as React from 'react'
import classNames from 'classnames'

import { getRepositoryStateKey, Repository } from '../../models/repository'
import { desktopToken as token } from '../lib/antd-theme'

import { Diff } from './index'
import {
  WorkingDirectoryFileChange,
  CommittedFileChange,
} from '../../models/status'
import {
  DiffSelection,
  DiffType,
  IDiff,
  ImageDiffType,
  ITextDiff,
  ILargeTextDiff,
} from '../../models/diff'

import { getFileContents, IFileContents } from './syntax-highlighting'
import { textDiffEquals } from './diff-helpers'
import noop from 'lodash/noop'

/**
 * The time (in milliseconds) we allow when loading a diff before
 * treating the diff load as slow.
 */
const SlowDiffLoadingThreshold = 150

type ChangedFile = WorkingDirectoryFileChange | CommittedFileChange

interface ISeamlessDiffSwitcherProps {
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
  readonly diff: IDiff | null

  /**
   * Externally-supplied contents of the old and new files backing the current
   * text diff.
   *
   * When this prop is defined (including `null`), the switcher treats it as the
   * authoritative source for syntax highlighting and context expansion and does
   * *not* fetch file contents from git. This is required for synthetic diffs
   * whose sides don't correspond to an addressable git revision (e.g. the
   * Copilot conflict resolution diffs, where the base is the on-disk conflicted
   * file and the target is arbitrary resolved content). A value of `null` means
   * the contents aren't ready yet and the diff should keep showing as loading.
   *
   * When left `undefined` the switcher loads contents from git as usual.
   */
  readonly externalFileContents?: IFileContents | null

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

interface ISeamlessDiffSwitcherState {
  /**
   * Whether or not the application is currently loading the next
   * diff that should be displayed.
   */
  readonly isLoadingDiff: boolean

  /**
   * Whether or not the application has taken more than
   * `SlowDiffLoadingThreshold` milliseconds trying to load the
   * diff
   */
  readonly isLoadingSlow: boolean

  /**
   * The current props for the SeamlessDiffSwitcher or a snapshot
   * of props from the last time we had a Diff to show if the
   * `isLoadingDiff` prop is true.
   */
  readonly propSnapshot: ISeamlessDiffSwitcherProps

  /** The diff that should be rendered */
  readonly diff: IDiff | null

  /** Contents of the old and new files related to the current text diff. */
  readonly fileContents: IFileContents | null
}

function isSameFile(a: ChangedFile, b: ChangedFile) {
  if (a === b) {
    return true
  }
  if (a.id !== b.id) {
    return false
  }
  // The file id omits revisions and is also shared by working tree changes.
  if (a instanceof CommittedFileChange || b instanceof CommittedFileChange) {
    return (
      a instanceof CommittedFileChange &&
      b instanceof CommittedFileChange &&
      a.commitish === b.commitish &&
      a.parentCommitish === b.parentCommitish
    )
  }
  return true
}

function isTextDiff(diff: IDiff): diff is ITextDiff | ILargeTextDiff {
  return diff.kind === DiffType.Text || diff.kind === DiffType.LargeText
}

function isSameTextRequest(
  a: ISeamlessDiffSwitcherProps,
  b: ISeamlessDiffSwitcherProps
) {
  return (
    getRepositoryStateKey(a.repository) ===
      getRepositoryStateKey(b.repository) &&
    isSameFile(a.file, b.file) &&
    a.diff !== null &&
    b.diff !== null &&
    isTextDiff(a.diff) &&
    isTextDiff(b.diff) &&
    textDiffEquals(a.diff, b.diff)
  )
}

/** Keep the last complete file, patch and contents together until the next
 * set is ready. Monaco can then replace its models in a single update.
 */
export class SeamlessDiffSwitcher extends React.Component<
  ISeamlessDiffSwitcherProps,
  ISeamlessDiffSwitcherState
> {
  public state: ISeamlessDiffSwitcherState = {
    isLoadingDiff: true,
    isLoadingSlow: false,
    propSnapshot: this.props,
    diff: null,
    fileContents: null,
  }

  public static getDerivedStateFromProps(
    props: ISeamlessDiffSwitcherProps,
    state: ISeamlessDiffSwitcherState
  ): Partial<ISeamlessDiffSwitcherState> {
    const { diff, externalFileContents } = props
    if (diff === null) {
      return { isLoadingDiff: true }
    }

    const ready = {
      isLoadingDiff: false,
      isLoadingSlow: false,
      propSnapshot: props,
    }
    if (!isTextDiff(diff)) {
      return { ...ready, diff, fileContents: null }
    }

    if (externalFileContents !== undefined) {
      // Synthetic diffs must never fall back to an unrelated Git revision.
      if (
        externalFileContents === null ||
        !isSameFile(externalFileContents.file, props.file)
      ) {
        return { isLoadingDiff: true }
      }
      return { ...ready, diff, fileContents: externalFileContents }
    }

    if (
      state.fileContents !== null &&
      state.propSnapshot.externalFileContents === undefined &&
      isSameTextRequest(state.propSnapshot, props)
    ) {
      // Selection and layout changes update the callbacks, but preserve both
      // model inputs even when an equivalent diff object was recreated.
      return ready
    }

    return { isLoadingDiff: true }
  }

  private slowLoadingTimeoutId: number | null = null
  private loadingState: { readonly props: ISeamlessDiffSwitcherProps } | null =
    null

  public componentDidMount() {
    if (this.state.isLoadingDiff) {
      this.scheduleSlowLoadingTimeout()
    }
    this.loadFileContentsIfNeeded()
  }

  public componentWillUnmount() {
    this.loadingState = null
    this.clearSlowLoadingTimeout()
  }

  public componentDidUpdate(
    _prevProps: ISeamlessDiffSwitcherProps,
    prevState: ISeamlessDiffSwitcherState
  ) {
    if (this.state.isLoadingDiff !== prevState.isLoadingDiff) {
      if (this.state.isLoadingDiff) {
        this.scheduleSlowLoadingTimeout()
      } else {
        this.clearSlowLoadingTimeout()
      }
    }
    this.loadFileContentsIfNeeded()
  }

  private async loadFileContentsIfNeeded() {
    const { diff, file, repository, externalFileContents } = this.props
    if (
      !this.state.isLoadingDiff ||
      diff === null ||
      !isTextDiff(diff) ||
      externalFileContents !== undefined
    ) {
      this.loadingState = null
      return
    }

    if (
      this.loadingState &&
      isSameTextRequest(this.loadingState.props, this.props)
    ) {
      return
    }

    // Each read gets a distinct identity, even when switching A -> B -> A.
    const request = { props: this.props }
    this.loadingState = request
    const fileContents = await getFileContents(repository, file)
    if (this.loadingState !== request) {
      return
    }

    this.setState((_state, props) => {
      if (
        this.loadingState !== request ||
        props.externalFileContents !== undefined ||
        !isSameTextRequest(request.props, props)
      ) {
        return null
      }
      return { propSnapshot: props, diff, fileContents }
    })
  }

  private onSlowLoadingTimeout = () => {
    this.setState({ isLoadingSlow: true })
  }

  private scheduleSlowLoadingTimeout() {
    this.clearSlowLoadingTimeout()
    this.slowLoadingTimeoutId = window.setTimeout(
      this.onSlowLoadingTimeout,
      SlowDiffLoadingThreshold
    )
  }

  private clearSlowLoadingTimeout() {
    if (this.slowLoadingTimeoutId !== null) {
      window.clearTimeout(this.slowLoadingTimeoutId)
      this.slowLoadingTimeoutId = null
    }
  }

  public render() {
    const { isLoadingDiff, isLoadingSlow, fileContents, diff } = this.state
    const {
      repository,
      imageDiffType,
      readOnly,
      hideWhitespaceInDiff,
      showSideBySideDiff,
      showDiffCheckMarks,
      onIncludeChanged,
      onDiscardChanges,
      file,
      onOpenSubmodule,
      onChangeImageDiffType,
    } = this.state.propSnapshot

    const className = classNames('seamless-diff-switcher', {
      loading: isLoadingDiff,
      slow: isLoadingDiff && isLoadingSlow,
      'has-diff': diff !== null,
    })

    const loadingIndicator =
      isLoadingDiff && (diff === null || isLoadingSlow) ? (
        <div className="loading-indicator">
          <Spin size="small" />
        </div>
      ) : null

    return (
      <div className={className} style={{ minHeight: token.controlHeightSM * 4 }}>
        {diff !== null ? (
          <Diff
            repository={repository}
            imageDiffType={imageDiffType}
            file={file}
            diff={diff}
            isLoadingDiff={isLoadingDiff}
            fileContents={fileContents}
            readOnly={readOnly}
            hideWhitespaceInDiff={hideWhitespaceInDiff}
            showSideBySideDiff={showSideBySideDiff}
            showDiffCheckMarks={showDiffCheckMarks}
            onIncludeChanged={isLoadingDiff ? noop : onIncludeChanged}
            onDiscardChanges={isLoadingDiff ? noop : onDiscardChanges}
            onOpenSubmodule={isLoadingDiff ? noop : onOpenSubmodule}
            onChangeImageDiffType={isLoadingDiff ? noop : onChangeImageDiffType}
          />
        ) : null}
        {loadingIndicator}
      </div>
    )
  }
}

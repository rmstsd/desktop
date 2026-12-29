import { Branch, BranchType } from '../models/branch'
import { TipState } from '../models/tip'
import { isAssistedCommitRepositoryLocked } from '../models/assisted-commit-run'
import { isRepositoryAffectedByAssistedCommit } from './git/repository-operation'
import {
  isRepositoryWithGitHubRepository,
  Repository,
} from '../models/repository'
import type { IBranchesState, IRepositoryState } from './app-state'

/** Keep the branch picker, sidebar and menu shortcuts in sync. */
export function areBranchActionsLocked(
  repository: Repository,
  state: IRepositoryState
) {
  return (
    state.branchesState.tip.kind === TipState.Unknown ||
    state.checkoutProgress !== null ||
    state.isCommitting ||
    state.isPushPullFetchInProgress ||
    state.pushPullFetchProgress !== null ||
    state.changesState.conflictState !== null ||
    isAssistedCommitRepositoryLocked(state.changesState.assistedCommit) ||
    isRepositoryAffectedByAssistedCommit(repository.path)
  )
}

/** Choose a safe checkout target before deleting the currently checked-out branch. */
export function getBranchAfterDeletion({
  branchesState,
  worktrees,
}: IRepositoryState): Branch | undefined {
  const { tip, defaultBranch, recentBranches, allBranches } = branchesState
  if (tip.kind !== TipState.Valid || tip.branch.ref === defaultBranch?.ref) {
    return undefined
  }

  // The reflog can be empty even with several local branches.
  const available = (candidate: Branch) =>
    candidate.ref !== tip.branch.ref &&
    candidate.type === BranchType.Local &&
    !worktrees.some(wt => wt.branch === candidate.ref)
  if (defaultBranch && available(defaultBranch)) {
    return defaultBranch
  }
  return recentBranches.find(available) ?? allBranches.find(available)
}

/**
 *
 * @param repository The repository to use.
 * @param branchesState The branches state of the repository.
 * @returns The default branch of the user's contribution target, or null if it's not known.
 *
 * This method will return the fork's upstream default branch, if the user
 * is contributing to the parent repository.
 *
 * Otherwise, this method will return the default branch of the passed in repository.
 */
export function findContributionTargetDefaultBranch(
  repository: Repository,
  { defaultBranch, upstreamDefaultBranch }: IBranchesState
): Branch | null {
  return isRepositoryWithGitHubRepository(repository)
    ? upstreamDefaultBranch ?? defaultBranch
    : defaultBranch
}

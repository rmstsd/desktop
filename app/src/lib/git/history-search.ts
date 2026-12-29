import escapeRegExp from 'lodash/escapeRegExp'
import { Commit, getCommitMessage } from '../../models/commit'
import type { Repository } from '../../models/repository'
import { git } from './core'

export type HistorySearchField =
  | 'all'
  | 'message'
  | 'sha'
  | 'author'
  | 'content'

export interface IHistorySearchQuery {
  readonly text: string
  readonly field: HistorySearchField
  readonly allHistory: boolean
  readonly onlyMatches: boolean
}

/** Match cached commits without starting a Git process for every keystroke. */
function matchesCommit(
  commit: Commit,
  field: HistorySearchField,
  text: string
) {
  const { author, sha } = commit
  return (
    ((field === 'all' || field === 'sha') && sha.includes(text)) ||
    ((field === 'all' || field === 'author') &&
      `${author.name} <${author.email}>`.toLowerCase().includes(text)) ||
    ((field === 'all' || field === 'message') &&
      getCommitMessage(commit).toLowerCase().includes(text))
  )
}

/**
 * Return only IDs in history order. Commit objects are fetched a page at a
 * time, even when a common author matches the repository's entire history.
 */
export async function searchHistory(
  repository: Repository,
  query: IHistorySearchQuery,
  loaded: ReadonlyArray<string>,
  lookup: ReadonlyMap<string, Commit>,
  signal: AbortSignal
): Promise<ReadonlyArray<string>> {
  signal.throwIfAborted()
  const { field, allHistory } = query
  const text = query.text.trim()
  const needle = text.toLowerCase()
  if (!text || (!allHistory && loaded.length === 0)) {
    return []
  }
  if (field === 'sha' && !/^[a-f0-9]+$/.test(needle)) {
    return []
  }
  if (!allHistory && field !== 'content') {
    return loaded.filter(sha => {
      const commit = lookup.get(sha)
      return commit && matchesCommit(commit, field, needle)
    })
  }

  // Include detached HEAD as well as local, remote and tagged commits. Stash
  // and notes have their own synthetic commits outside the history browser.
  const revisions = allHistory
    ? [
        '--date-order',
        '--exclude=refs/stash',
        '--exclude=refs/notes/*',
        '--all',
      ]
    : ['--no-walk=unsorted', '--stdin']
  const read = async (format: string, ...options: string[]) => {
    const { stdout } = await git(
      [
        'log',
        '--no-color',
        '--no-notes',
        '--no-show-signature',
        '--regexp-ignore-case',
        '-z',
        `--format=${format}`,
        ...options,
        '--no-patch',
        ...revisions,
        '--',
      ],
      repository.path,
      'searchHistory',
      { signal, stdin: allHistory ? undefined : loaded.join('\n') }
    )
    signal.throwIfAborted()
    return stdout.split('\0').filter(Boolean)
  }

  if (field === 'content') {
    // -G examines added and removed lines, including replacements where the
    // number of occurrences did not change. Treat code fragments literally.
    return read(
      '%H',
      '--root',
      '--diff-merges=first-parent',
      '--no-ext-diff',
      '--no-textconv',
      `-G${escapeRegExp(text)}`
    )
  }
  if (field === 'sha') {
    return (await read('%H')).filter(sha => sha.includes(needle))
  }
  const messages = () => read('%H', '--fixed-strings', `--grep=${text}`)
  if (field === 'message') {
    return messages()
  }

  // Git combines --author and --grep with AND. Merge the two sets by SHA
  // instead, keeping the graph's original date order and avoiding duplicates.
  const [authors, messageMatches] = await Promise.all([
    read('%H %an <%ae>'),
    field === 'all' ? messages() : [],
  ])
  const matches = new Set(messageMatches)
  const result: string[] = []
  for (const row of authors) {
    const separator = row.indexOf(' ')
    const sha = row.slice(0, separator)
    if (
      (field === 'all' && (matches.has(sha) || sha.includes(needle))) ||
      row
        .slice(separator + 1)
        .toLowerCase()
        .includes(needle)
    ) {
      result.push(sha)
    }
  }
  return result
}

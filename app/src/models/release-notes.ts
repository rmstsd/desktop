export type ReleaseMetadata = {
  readonly name: string
  readonly notes: ReadonlyArray<string>
  readonly pub_date: string
  readonly version: string
}

type ItemEntryKind =
  | 'new'
  | 'fixed'
  | 'improved'
  | 'removed'
  | 'added'
  | 'pretext'
  | 'other'

export type ReleaseNote = {
  readonly kind: ItemEntryKind
  readonly message: string
}

export type ReleaseSummary = {
  readonly latestVersion: string
  /** Original publication timestamp used to check how recent a release is. */
  readonly datePublished: string
  readonly pretext: ReadonlyArray<ReleaseNote>
  readonly enhancements: ReadonlyArray<ReleaseNote>
  readonly bugfixes: ReadonlyArray<ReleaseNote>
  readonly other: ReadonlyArray<ReleaseNote>
  readonly thankYous: ReadonlyArray<ReleaseNote>
}

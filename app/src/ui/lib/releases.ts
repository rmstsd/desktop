export const ReleaseNotesUri = __WIN32__
  ? __UPDATES_URL__.replace(/\/latest\/download$/, '')
  : __RELEASE_CHANNEL__ === 'beta'
  ? 'https://desktop.github.com/release-notes/?env=beta'
  : 'https://desktop.github.com/release-notes/'

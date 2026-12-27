import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  getFileTreeRows,
  getFilesInDirectory,
  toggleDirectory,
} from '../../src/lib/file-tree'

function tree(
  files: ReadonlyArray<string>,
  collapsed: ReadonlySet<string> = new Set()
) {
  return getFileTreeRows(files, file => file, collapsed)
}

describe('File tree', () => {
  it('limits directory actions to descendants and preserves original file objects', () => {
    const files = [
      'src',
      'src/a.ts',
      'src/nested/b.ts',
      'src-old/c.ts',
      'Src/d.ts',
      'other.ts',
    ].map(path => ({ path }))
    assert.deepEqual(
      getFilesInDirectory(files, file => file.path, 'src'),
      [files[1], files[2]]
    )
    assert.deepEqual(
      getFilesInDirectory(files, file => file.path, 'src/nested'),
      [files[2]]
    )
    assert.deepEqual(
      getFilesInDirectory(files.slice(2), file => file.path, 'src'),
      [files[2]]
    )
  })

  it('uses platform path separators for directory context actions', () => {
    const files = ['src/a.ts', 'src\\nested\\b.ts', 'src-other/c.ts']
    assert.deepEqual(
      getFilesInDirectory(files, path => path, 'src'),
      __WIN32__ ? files.slice(0, 2) : files.slice(0, 1)
    )
  })

  it('orders directories before files naturally and preserves original file identities', () => {
    const files = ['a', 'sub10/b', 'sub2/a10', 'sub2/a2'].map(path => ({
      path,
    }))
    const rows = getFileTreeRows(files, file => file.path, new Set())
    assert.deepEqual(
      rows.map(row =>
        row.kind === 'directory'
          ? [row.name, row.depth, row.count]
          : [row.item.path, row.depth, row.index]
      ),
      [
        ['sub2', 0, 2],
        ['sub2/a2', 1, 3],
        ['sub2/a10', 1, 2],
        ['sub10', 0, 1],
        ['sub10/b', 1, 1],
        ['a', 0, 0],
      ]
    )
    for (const row of rows) {
      if (row.kind === 'file') {
        assert.equal(row.item, files[row.index])
      }
    }
  })

  it('counts descendants and remembers nested folds after reopening their parent', () => {
    const files = ['app/src/ui/a', 'app/src/ui/b', 'app/c', 'd']
    const nested = new Set(['app/src/ui'])
    const closed = toggleDirectory(nested, 'app')
    const reopened = toggleDirectory(closed, 'app')
    assert.deepEqual(reopened, nested)
    assert.deepEqual(closed, new Set(['app', 'app/src/ui']))
    assert.deepEqual(tree(files, closed), [
      {
        kind: 'directory',
        name: 'app',
        path: 'app',
        count: 3,
        depth: 0,
        collapsed: true,
      },
      { kind: 'file', item: 'd', index: 3, depth: 0 },
    ])
    const rows = tree(files, reopened)
    assert.equal(rows.length, 5)
    assert.deepEqual(rows[2], {
      kind: 'directory',
      name: 'ui',
      path: 'app/src/ui',
      count: 2,
      depth: 2,
      collapsed: true,
    })
  })

  it('keeps case distinct and allows files and directories to share a name', () => {
    const rows = tree(['src', 'src/a', 'Src/a'], new Set(['src']))
    assert.deepEqual(
      rows.filter(r => r.kind === 'file').map(r => r.item),
      ['Src/a', 'src']
    )
    assert.deepEqual(tree([]), [])
  })

  it('treats submodules as files and uses forward slashes for directory keys', () => {
    const path = __WIN32__ ? 'app\\lib/vendor/' : 'app/lib/vendor/'
    const rows = tree([path])
    assert.deepEqual(
      rows.map(row => (row.kind === 'directory' ? row.path : row.item)),
      ['app', 'app/lib', path]
    )
  })
})

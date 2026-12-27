/** A directory in the visible tree. Its count includes files in closed folders. */
export interface IFileTreeDirectory {
  readonly kind: 'directory'
  readonly path: string
  readonly name: string
  readonly depth: number
  readonly collapsed: boolean
  readonly count: number
}

/** File indices refer to the input list, independent of folding or sorting. */
export type FileTreeRow<T> =
  | IFileTreeDirectory
  | {
      readonly kind: 'file'
      readonly item: T
      readonly index: number
      readonly depth: number
    }

interface IDirectory {
  readonly children: Map<string, IDirectory>
  readonly files: Array<{ readonly name: string; readonly index: number }>
  count: number
}

const collator = new Intl.Collator(undefined, { numeric: true })

/** Find matching descendants, including files inside collapsed folders. */
export function getFilesInDirectory<T>(
  items: ReadonlyArray<T>,
  getPath: (item: T) => string,
  directory: string
): ReadonlyArray<T> {
  const prefix = `${directory}/`
  return items.filter(item => {
    const path = getPath(item)
    const normalized = __WIN32__ ? path.replaceAll('\\', '/') : path
    return normalized.startsWith(prefix)
  })
}

function createDirectory(): IDirectory {
  return { children: new Map(), files: [], count: 0 }
}

/** Group repository-relative paths into visible, directory-first rows. */
export function getFileTreeRows<T>(
  items: ReadonlyArray<T>,
  getPath: (item: T) => string,
  collapsed: ReadonlySet<string>
): ReadonlyArray<FileTreeRow<T>> {
  const root = createDirectory()
  for (const [index, item] of items.entries()) {
    const path = getPath(item)
    // A trailing separator on an untracked submodule still denotes a file row.
    const parts = path.split(__WIN32__ ? /[\\/]/ : '/').filter(Boolean)
    const name = parts.pop() ?? path
    let parent = root
    for (const part of parts) {
      let child = parent.children.get(part)
      if (!child) {
        child = createDirectory()
        parent.children.set(part, child)
      }
      child.count++
      parent = child
    }
    parent.files.push({ name, index })
  }

  const rows = new Array<FileTreeRow<T>>()
  function appendChildren(parent: IDirectory, prefix: string, depth: number) {
    const directories = Array.from(parent.children)
    directories.sort(([a], [b]) => collator.compare(a, b))
    for (const [name, child] of directories) {
      const path = prefix + name
      const closed = collapsed.has(path)
      rows.push({
        kind: 'directory',
        name,
        path,
        depth,
        collapsed: closed,
        count: child.count,
      })
      if (!closed) {
        appendChildren(child, path + '/', depth + 1)
      }
    }

    parent.files.sort((a, b) => collator.compare(a.name, b.name))
    for (const { index } of parent.files) {
      rows.push({ kind: 'file', item: items[index], index, depth })
    }
  }
  appendChildren(root, '', 0)
  return rows
}

/** Toggle a single path while retaining the folded state of its descendants. */
export function toggleDirectory(
  collapsed: ReadonlySet<string>,
  path: string
): ReadonlySet<string> {
  const next = new Set(collapsed)
  if (!next.delete(path)) {
    next.add(path)
  }
  return next
}

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import '../helpers/ui/setup'
import { fireEvent, render } from '@testing-library/react'
import { ManualConflictResolution } from '../../src/models/manual-conflict-resolution'
import {
  AppFileStatus,
  AppFileStatusKind as Kind,
  ConflictsWithMarkers,
  GitStatusEntry,
  UnmergedEntrySummary,
} from '../../src/models/status'
import { FileIcon, FileStatusLabel } from '../../src/ui/lib/file-status'
import { FileListLabel, FileTreeDirectory } from '../../src/ui/lib/file-tree'

const conflict: ConflictsWithMarkers = {
  kind: Kind.Conflicted,
  entry: {
    kind: 'conflicted',
    action: UnmergedEntrySummary.BothModified,
    us: GitStatusEntry.UpdatedButUnmerged,
    them: GitStatusEntry.UpdatedButUnmerged,
  },
  conflictMarkerCount: 3,
}

const source = { oldPath: 'src/old.ts', renameIncludesModifications: false }

describe('File and directory icons', () => {
  it('distinguishes each file state by shape as well as its status label', () => {
    const states: ReadonlyArray<[AppFileStatus, string]> = [
      [{ kind: Kind.New }, '新增'],
      [{ kind: Kind.Untracked }, '未跟踪'],
      [{ kind: Kind.Modified }, '已修改'],
      [{ kind: Kind.Deleted }, '已删除'],
      [{ kind: Kind.Renamed, ...source }, '已重命名'],
      [{ kind: Kind.Copied, ...source }, '已复制'],
      [conflict, '冲突'],
      [{ ...conflict, conflictMarkerCount: 0 }, '已解决'],
    ]
    const { container, rerender } = render(<FileIcon />)
    const icon = () => {
      const element = container.querySelector<SVGSVGElement>('.file-icon')
      assert.ok(element)
      return element
    }
    assert.equal(icon().dataset.status, 'Unchanged')
    const shapes = new Set([icon().innerHTML])
    const colors = new Set<string>()
    for (const [status, label] of states) {
      rerender(
        <>
          <FileIcon status={status} />
          <FileStatusLabel status={status} />
        </>
      )
      const text = container.querySelector<HTMLElement>('.file-status-label')
      assert.equal(text?.textContent, label)
      assert.equal(icon().style.color, text.style.color)
      shapes.add(icon().innerHTML)
      if ([Kind.New, Kind.Deleted, Kind.Modified].includes(status.kind)) {
        colors.add(icon().style.color)
      }
    }
    assert.equal(shapes.size, states.length + 1)
    assert.equal(colors.size, 3)
  })

  it('updates the conflict icon and label when a resolution is chosen or undone', () => {
    const status = { kind: Kind.Conflicted, entry: conflict.entry } as const
    const row = (manualResolution?: ManualConflictResolution) => (
      <>
        <FileIcon status={status} manualResolution={manualResolution} />
        <FileStatusLabel status={status} manualResolution={manualResolution} />
      </>
    )
    const { container, rerender } = render(row())
    assert.ok(container.querySelector('[data-status="Conflicted"]'))
    rerender(row(ManualConflictResolution.ours))
    assert.ok(container.querySelector('[data-status="Resolved"]'))
    assert.equal(container.textContent, '已解决')
    rerender(row())
    assert.ok(container.querySelector('[data-status="Conflicted"]'))
    assert.equal(container.textContent, '冲突')
  })

  it('keeps one leading icon and both names when switching between tree and list', () => {
    const row = (treeView: boolean) => (
      <FileListLabel
        path="src/new.ts"
        status={{ kind: Kind.Renamed, ...source }}
        treeView={treeView}
        focused={false}
        availableWidth={320}
        matches={{ title: [4, 5, 6], subtitle: [] }}
      />
    )
    const { container, rerender } = render(row(true))
    assert.equal(container.querySelector('mark')?.textContent, 'new')
    for (const treeView of [true, false]) {
      rerender(row(treeView))
      const label = container.querySelector('.file-list-label')
      assert.equal(label?.querySelectorAll('.file-icon').length, 1)
      assert.equal(
        label.firstElementChild?.getAttribute('data-status'),
        'Renamed'
      )
      assert.match(label.textContent, /old\.ts.*new\.ts/)
    }
  })

  it('switches folder shapes without losing the count or keyboard controls', () => {
    const toggled: string[] = []
    const folder = (collapsed: boolean) => (
      <FileTreeDirectory
        row={{
          kind: 'directory',
          path: 'app/src',
          name: 'src',
          depth: 1,
          count: 4,
          collapsed,
        }}
        onToggle={path => toggled.push(path)}
      />
    )
    const { container, rerender, getByRole } = render(folder(true))
    const icon = () => container.querySelector('.folder-icon')
    const closed = icon()?.innerHTML
    assert.equal(icon()?.getAttribute('data-expanded'), 'false')
    fireEvent.keyDown(getByRole('button'), { key: 'ArrowRight' })
    rerender(folder(false))
    assert.equal(icon()?.getAttribute('data-expanded'), 'true')
    assert.notEqual(icon()?.innerHTML, closed)
    assert.equal(container.querySelector('.folder-count')?.textContent, '4')
    fireEvent.keyDown(getByRole('button'), { key: 'ArrowLeft' })
    assert.deepEqual(toggled, ['app/src', 'app/src'])
  })
})

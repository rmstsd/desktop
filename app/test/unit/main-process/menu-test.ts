import { describe, it } from 'node:test'
import assert from 'node:assert'
import {
  ensureItemIds,
  buildDefaultMenuTemplate,
} from '../../../src/main-process/menu'
import type { MenuLabelsEvent } from '../../../src/models/menu-labels'

/** Extract the Windows-style access key from a menu item label, if any. */
function getAccessKey(label: string): string | null {
  const m = label.match(/(?<!&)&([^&])/)
  return m ? m[1].toLowerCase() : null
}

function* menuLabels(
  items: ReadonlyArray<Electron.MenuItemConstructorOptions>
): IterableIterator<string> {
  for (const item of items) {
    if (item.type !== 'separator') {
      yield item.label ?? ''
    }
    if (Array.isArray(item.submenu)) {
      yield* menuLabels(item.submenu)
    }
  }
}

type DuplicateAccessKey = {
  readonly menuPath: string
  readonly accessKey: string
  readonly firstLabel: string
  readonly secondLabel: string
}

/**
 * Recursively walk a menu template and collect any duplicate access keys
 * within the same submenu level.
 */
function findDuplicateAccessKeys(
  items: ReadonlyArray<Electron.MenuItemConstructorOptions>,
  menuPath = 'root'
): ReadonlyArray<DuplicateAccessKey> {
  const duplicates: DuplicateAccessKey[] = []
  const seenKeys = new Map<string, string>()

  for (const item of items) {
    if (item.type === 'separator') {
      continue
    }
    if (item.visible === false) {
      continue
    }

    const label = item.label
    if (label !== undefined) {
      const accessKey = getAccessKey(label)
      if (accessKey !== null) {
        const existingLabel = seenKeys.get(accessKey)
        if (existingLabel !== undefined) {
          duplicates.push({
            menuPath,
            accessKey,
            firstLabel: existingLabel,
            secondLabel: label,
          })
        } else {
          seenKeys.set(accessKey, label)
        }
      }
    }

    const submenu = item.submenu
    if (submenu !== undefined && Array.isArray(submenu)) {
      const childPath =
        label !== undefined ? `${menuPath} > ${label}` : menuPath
      duplicates.push(...findDuplicateAccessKeys(submenu, childPath))
    }
  }

  return duplicates
}

describe('main-process menu', () => {
  describe('ensureItemIds', () => {
    it('leaves explicitly specified ids', () => {
      const template: Electron.MenuItemConstructorOptions[] = [
        { label: 'File', id: 'foo' },
      ]

      ensureItemIds(template)

      assert.equal(template[0].id, 'foo')
    })

    it('assigns ids to items which lack it', () => {
      const template: Electron.MenuItemConstructorOptions[] = [
        { label: 'File' },
      ]

      ensureItemIds(template)

      assert.equal(template[0].id, '@.File')
    })

    it('assigns ids recursively', () => {
      const template: Electron.MenuItemConstructorOptions[] = [
        {
          label: 'File',
          id: 'foo',
          submenu: [
            { label: 'Open' },
            { label: 'Close' },
            {
              label: 'More',
              submenu: [{ label: 'Even more' }],
            },
          ],
        },
      ]

      ensureItemIds(template)

      assert.equal(template[0].id, 'foo')

      const firstSubmenu = template[0]
        .submenu as Electron.MenuItemConstructorOptions[]

      assert.equal(firstSubmenu[0].id, 'foo.Open')
      assert.equal(firstSubmenu[1].id, 'foo.Close')
      assert.equal(firstSubmenu[2].id, 'foo.More')

      const secondSubmenu = firstSubmenu[2]
        .submenu as Electron.MenuItemConstructorOptions[]

      assert.equal(secondSubmenu[0].id, 'foo.More.Even more')
    })

    it('handles duplicate generated ids', () => {
      const template: Electron.MenuItemConstructorOptions[] = [
        { label: 'foo' },
        { label: 'foo' },
      ]

      ensureItemIds(template)

      assert.equal(template[0].id, '@.foo')
      assert.equal(template[1].id, '@.foo1')
    })
  })

  describe('getAccessKey handles escaped ampersands', () => {
    it('does not treat && as an access key prefix', () => {
      // "Save && Upload" has a literal ampersand, no access key
      assert.equal(getAccessKey('Save && Upload'), null)
    })

    it('does not treat && at start of word as access key', () => {
      // "Ben&&Jerrys" has a literal ampersand, no access key
      assert.equal(getAccessKey('Ben&&Jerrys'), null)
    })

    it('extracts access key after escaped ampersand', () => {
      // "Save && &Upload" has a literal ampersand AND an access key 'u'
      assert.equal(getAccessKey('Save && &Upload'), 'u')
    })

    it('extracts normal access key correctly', () => {
      assert.equal(getAccessKey('&File'), 'f')
      assert.equal(getAccessKey('E&xit'), 'x')
    })
  })

  describe('buildDefaultMenuTemplate', () => {
    it('omits pull request actions while keeping repository synchronization commands', () => {
      const template = buildDefaultMenuTemplate({
        selectedShell: null,
        selectedExternalEditor: null,
        hasCurrentPullRequest: true,
      })
      const labels = Array.from(menuLabels(template))
      assert.ok(labels.every(label => !label.includes('拉取请求')))
      const collectIds = (
        items: ReadonlyArray<Electron.MenuItemConstructorOptions>
      ): string[] =>
        items.flatMap(item => [
          item.id ?? '',
          ...(Array.isArray(item.submenu) ? collectIds(item.submenu) : []),
        ])
      const ids = collectIds(template)
      for (const id of ['fetch', 'pull', 'push']) assert.ok(ids.includes(id))
      for (const id of ['preview-pull-request', 'create-pull-request'])
        assert.ok(!ids.includes(id))
    })

    it('omits Copilot handoff in production', t => {
      const preview = process.env.GITHUB_DESKTOP_PREVIEW_FEATURES
      const originalGlobals = {
        __DEV__,
        __RELEASE_CHANNEL__,
      }

      t.after(() => {
        Object.assign(globalThis, originalGlobals)
        if (preview === undefined) {
          delete process.env.GITHUB_DESKTOP_PREVIEW_FEATURES
        } else {
          process.env.GITHUB_DESKTOP_PREVIEW_FEATURES = preview
        }
      })

      delete process.env.GITHUB_DESKTOP_PREVIEW_FEATURES
      Object.assign(globalThis, {
        __DEV__: false,
        __RELEASE_CHANNEL__: 'production',
      })

      const template = buildDefaultMenuTemplate(baseParams)
      const repository = template.find(item => item.id === 'repository')
      assert.ok(Array.isArray(repository?.submenu))
      assert.ok(
        !repository.submenu.some(item => item.id === 'open-in-copilot-app')
      )
    })

    // The boolean parameters that affect which labels (and therefore access
    // keys) appear in the menu. We generate all 2^N combinations to ensure no
    // state produces a duplicate access key in any submenu.
    const variantKeys = [
      'isStashedChangesVisible',
      'isChangesFilterVisible',
      'hasCurrentPullRequest',
      'isForcePushForCurrentRepository',
    ] as const

    type VariantKey = (typeof variantKeys)[number]

    const baseParams: MenuLabelsEvent = {
      selectedShell: null,
      selectedExternalEditor: null,
    }

    it('keeps branch and worktree menus without the repository picker shortcut', () => {
      const view = buildDefaultMenuTemplate(baseParams).find(
        item => item.label === '视图'
      )
      assert.ok(Array.isArray(view?.submenu))
      assert.ok(view.submenu.some(item => item.id === 'show-branches-list'))
      assert.ok(view.submenu.some(item => item.id === 'show-worktrees-list'))
      assert.ok(view.submenu.every(item => item.label !== '仓库列表'))
      assert.ok(view.submenu.every(item => item.accelerator !== 'CmdOrCtrl+T'))
    })

    it('keeps window zoom controls without pane resizing commands', () => {
      const view = buildDefaultMenuTemplate(baseParams).find(
        item => item.label === '视图'
      )
      assert.ok(Array.isArray(view?.submenu))
      const labels = view.submenu.map(item => item.label)
      const shortcuts = view.submenu.map(item => item.accelerator)
      assert.ok(!labels.includes('扩大当前面板'))
      assert.ok(!labels.includes('缩小当前面板'))
      assert.ok(!shortcuts.includes('CmdOrCtrl+9'))
      assert.ok(!shortcuts.includes('CmdOrCtrl+8'))
      for (const label of ['重置缩放', '放大', '缩小']) {
        assert.ok(labels.includes(label))
      }
    })

    it('starts the Windows Help menu with logs and keeps updates and About', t => {
      const original = { __WIN32__, __DARWIN__, __RELEASE_CHANNEL__ }
      t.after(() => {
        Object.assign(globalThis, original)
      })
      Object.assign(globalThis, {
        __WIN32__: true,
        __DARWIN__: false,
        __RELEASE_CHANNEL__: 'production',
      })

      const help = buildDefaultMenuTemplate(baseParams).find(
        item => item.label === '帮助'
      )
      assert.ok(Array.isArray(help?.submenu))
      assert.strictEqual(help.submenu[0]?.label, '在文件资源管理器中显示日志')
      const check = help.submenu.find(item => item.id === 'check-for-updates')
      assert.strictEqual(check?.label, '检查更新')
      assert.strictEqual(check.visible, true)
      assert.strictEqual(typeof check.click, 'function')
      assert.ok(help.submenu.some(item => item.id === 'about'))
    })

    it('uses Chinese labels throughout the development Help menu', t => {
      const original = { __DEV__ }
      t.after(() => {
        Object.assign(globalThis, original)
      })
      Object.assign(globalThis, { __DEV__: true })

      const help = buildDefaultMenuTemplate(baseParams).find(
        item => item.role === 'help' || item.label === '帮助'
      )
      assert.ok(Array.isArray(help?.submenu))
      assert.ok(help.submenu.some(item => Array.isArray(item.submenu)))

      for (const label of menuLabels(help.submenu)) {
        assert.match(label, /\p{Script=Han}/u)
        assert.doesNotMatch(label, /copilot/i)
      }
    })

    it('keeps editor commands without the Copilot shortcut', () => {
      const template = buildDefaultMenuTemplate(baseParams)
      const repository = template.find(item => item.id === 'repository')
      assert.ok(Array.isArray(repository?.submenu))
      assert.ok(
        repository.submenu.every(
          item => item.accelerator !== 'CmdOrCtrl+Shift+J'
        )
      )
      assert.ok(
        repository.submenu.some(item => item.id === 'open-with-external-editor')
      )
      assert.ok(
        repository.submenu.some(item => item.id === 'open-external-editor')
      )
    })

    it('avoids duplicate access keys and trailing ellipses in every menu variant', () => {
      const combinationCount = 1 << variantKeys.length

      for (let bits = 0; bits < combinationCount; bits++) {
        const variantEntries = variantKeys.map(
          (key, i) => [key, !!(bits & (1 << i))] as [VariantKey, boolean]
        )

        const params: MenuLabelsEvent = {
          ...baseParams,
          ...Object.fromEntries(variantEntries),
        }

        const template = buildDefaultMenuTemplate(params)
        for (const label of menuLabels(template)) {
          assert.doesNotMatch(label, /(?:…|\.{3})\s*$/)
          assert.doesNotMatch(label, /copilot/i)
        }
        const duplicates = findDuplicateAccessKeys(template)

        assert.deepStrictEqual(
          duplicates,
          [],
          `Duplicate access keys found with params ${JSON.stringify(
            params
          )}: ${JSON.stringify(duplicates)}`
        )
      }
    })
  })
})

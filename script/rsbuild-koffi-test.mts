import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { mkdir, readdir, readFile, writeFile } from 'fs/promises'
import { join, resolve } from 'path'
import { createRsbuild } from '@rsbuild/core'
import temp from '../app/test/helpers/temp.js'
import { getKoffiConfig, nativeAddonRule } from './rsbuild-native.mjs'

const targets = (['darwin', 'win32', 'linux'] as const).flatMap(platform =>
  ['arm64', 'x64'].map(arch => ({
    platform,
    arch,
    name: `${platform}-${arch}`,
  }))
)

describe('Koffi Rsbuild output', () => {
  for (const { platform, arch, name: target } of targets) {
    it(`bundles only ${target} when other native packages are installed`, async t => {
      const root = await temp.createTempDirectory(t)
      const nodeModules = join(root, 'node_modules')
      for (const { name: installedTarget } of targets) {
        const directory = join(
          nodeModules,
          '@koromix',
          `koffi-${installedTarget}`
        )
        await mkdir(directory, { recursive: true })
        await writeFile(
          join(directory, 'package.json'),
          JSON.stringify({
            name: `@koromix/koffi-${installedTarget}`,
            main: 'index.js',
            type: 'module',
          })
        )
        await writeFile(
          join(directory, 'index.js'),
          "export { default } from './koffi.node'"
        )
        await writeFile(join(directory, 'koffi.node'), installedTarget)
      }

      const entry = join(root, 'index.js')
      await writeFile(entry, "import koffi from 'koffi'; export default koffi")
      const koffi = getKoffiConfig(nodeModules, platform, arch)
      const rsbuild = await createRsbuild({
        config: {
          root,
          mode: 'production',
          source: { entry: { bundle: entry } },
          output: {
            distPath: { root: 'out', js: '' },
            filenameHash: false,
            minify: false,
          },
          splitChunks: false,
          tools: {
            htmlPlugin: false,
            rspack: {
              target: 'electron-renderer',
              output: { library: { type: 'commonjs2' } },
              resolve: {
                ...koffi.resolve,
                modules: [
                  nodeModules,
                  resolve(import.meta.dirname, '../app/node_modules'),
                ],
              },
              module: { rules: [nativeAddonRule, ...koffi.module.rules] },
              plugins: koffi.plugins,
            },
          },
        },
      })
      const build = await rsbuild.build()
      await build.close()
      assert.deepEqual((await readdir(join(root, 'out'))).sort(), [
        'bundle.js',
        'koffi.node',
      ])
      assert.equal(await readFile(join(root, 'out/koffi.node'), 'utf8'), target)
    })
  }

  it('fails before compiling when the target native package is missing', async t => {
    const root = await temp.createTempDirectory(t)
    assert.throws(
      () => getKoffiConfig(join(root, 'node_modules'), 'darwin', 'x64'),
      /Cannot find module '@koromix\/koffi-darwin-x64'/
    )
  })
})

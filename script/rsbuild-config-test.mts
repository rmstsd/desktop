import { createRsbuild, rspack } from '@rsbuild/core'
import assert from 'node:assert/strict'
import { it } from 'node:test'
import { desktopConfig } from '../app/rsbuild.config.mjs'

it('serves only the renderer at the URL embedded in the development app', async t => {
  const env = process.env
  t.after(() => {
    process.env = env
  })
  process.env = { ...env, NODE_ENV: 'development', PORT: '3123' }

  const dev = desktopConfig('serve')
  assert.equal(dev.output?.cleanDistPath, false)
  const server = await createRsbuild({ config: dev })
  const configs = await server.initConfigs({ action: 'dev' })
  assert.equal(configs.length, 1)
  const [renderer] = configs
  assert.equal(renderer.name, 'renderer')
  assert.equal(renderer.target, 'electron-renderer')
  assert.equal(renderer.output?.publicPath, 'http://localhost:3123/build/')
  assert.ok(
    renderer.plugins?.some(p => p instanceof rspack.HotModuleReplacementPlugin)
  )

  const build = await createRsbuild({ config: desktopConfig('build') })
  const entries = await build.initConfigs({ action: 'build' })
  const ui = entries.find(entry => entry.name === 'renderer')
  assert.equal(ui?.output?.publicPath, renderer.output?.publicPath)
  assert.deepEqual(
    entries.map(entry => entry.name).sort(),
    ['cli', 'crash', 'highlighter', 'main', 'renderer']
  )
})

it('loads production scripts and styles locally without a dev server', t => {
  const env = process.env
  t.after(() => {
    process.env = env
  })
  process.env = { ...env, NODE_ENV: 'production' }

  const config = desktopConfig('build')
  assert.equal(config.environments?.renderer.output?.assetPrefix, './')
  assert.equal(config.output?.injectStyles, false)
})

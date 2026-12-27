import { rspack, type EnvironmentConfig, type RsbuildConfig } from '@rsbuild/core'
import { pluginReact } from '@rsbuild/plugin-react'
import { pluginSass } from '@rsbuild/plugin-sass'
import tailwindcss from '@tailwindcss/postcss'
import { join } from 'node:path'
import appInfo from './app-info.js'
import distInfo from '../script/dist-info.js'
import {
  copilotRendererPlugin,
  getKoffiConfig,
  nativeAddonRule,
} from '../script/rsbuild-native.mjs'

const root = join(import.meta.dirname, '..')
const runMode = 'codemirror/addon/runmode/runmode.node.js'

function source(name: string, entry: string, kind = name) {
  return {
    entry: { [name]: join(import.meta.dirname, 'src', entry) },
    define: { __PROCESS_KIND__: JSON.stringify(kind) },
  }
}

function nodeEntry(name: 'main' | 'cli', entry: string): EnvironmentConfig {
  return {
    source: source(name, entry),
    output: { target: 'node', autoExternal: false, module: false },
    tools: {
      rspack: {
        target: name === 'main' ? 'electron-main' : 'node',
        node: { __dirname: false, __filename: false },
      },
    },
  }
}

function highlighter(): EnvironmentConfig {
  return {
    source: {
      ...source('highlighter', 'highlighter/index.ts'),
      tsconfigPath: join(import.meta.dirname, 'src/highlighter/tsconfig.json'),
    },
    output: { target: 'web-worker' },
    // The worker must not load CodeMirror's DOM-dependent editor.
    resolve: {
      alias: {
        'codemirror$': runMode,
        '../lib/codemirror$': runMode,
        '../../lib/codemirror$': runMode,
        '../../addon/runmode/runmode$': runMode,
      },
    },
    tools: {
      rspack: {
        module: { parser: { javascript: { dynamicImportMode: 'lazy' } } },
        output: { chunkFilename: 'highlighter/[name].js' },
        optimization: {
          chunkIds: 'named',
          splitChunks: {
            cacheGroups: {
              modes: {
                enforce: true,
                name(module) {
                  const file = module.nameForCondition() ?? ''
                  const mode =
                    /[\\/]codemirror[\\/]mode[\\/](\w+)[\\/]/i.exec(file)
                  if (mode) {
                    return `mode/${mode[1]}`
                  }
                  const external = /[\\/]codemirror-mode-(\w+)[\\/]/i.exec(file)
                  return external ? `ext/${external[1]}` : 'common'
                },
              },
            },
          },
        },
      },
    },
  }
}

function renderer(port: number, development: boolean): EnvironmentConfig {
  const prefix = `http://localhost:${port}/build/`
  const koffi = getKoffiConfig(
    join(import.meta.dirname, 'node_modules'),
    process.platform,
    distInfo.getDistArchitecture()
  )

  return {
    source: source('renderer', 'ui/index.tsx', 'ui'),
    plugins: [copilotRendererPlugin()],
    html: { template: join(import.meta.dirname, 'static/index.html') },
    output: {
      filename: { html: 'index.html' },
      assetPrefix: development ? prefix : './',
    },
    dev: {
      assetPrefix: prefix,
      client: { host: 'localhost', port, protocol: 'ws' },
    },
    tools: {
      postcss: {
        postcssOptions: ({ resourcePath }) => ({
          plugins: resourcePath.endsWith('heroui.css') ? [tailwindcss()] : [],
        }),
      },
      rspack: async config => {
        config.target = 'electron-renderer'
        config.node = { __dirname: false, __filename: false }
        config.resolve.aliasFields = []
        config.resolve.alias = { ...config.resolve.alias, ...koffi.resolve.alias }
        config.module.rules = [
          ...(config.module.rules ?? []),
          nativeAddonRule,
          ...koffi.module.rules,
          { test: /\.cmd$/, type: 'asset/resource' },
        ]
        config.plugins.push(...koffi.plugins)
        if (!development) {
          const { RsdoctorRspackPlugin } = await import('@rsdoctor/core')
          // Rsdoctor rewrites devtool sources to absolute build-machine paths.
          // Register source maps explicitly to keep the shipped maps portable.
          config.devtool = false
          config.plugins.push(
            new rspack.SourceMapDevToolPlugin({ filename: '[file].map' }),
            new RsdoctorRspackPlugin({
              features: ['bundle'],
              disableClientServer: true,
              autoOpenBrowser: false,
              output: {
                mode: 'brief',
                reportDir: join(root, 'out'),
                options: {
                  htmlOptions: { reportHtmlName: 'renderer.report.html' },
                },
              },
            })
          )
        }
      },
    },
  }
}

/** Build all five entry points, or serve just the renderer for Electron. */
export function desktopConfig(action: 'build' | 'serve'): RsbuildConfig {
  const serve = action === 'serve'
  const development = process.env.NODE_ENV !== 'production'
  const port = development ? Number(process.env.PORT ?? 3000) : 3000
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid development port: ${process.env.PORT}`)
  }

  const environments: Record<string, EnvironmentConfig> = {
    renderer: renderer(port, development),
  }
  if (!serve) {
    environments.main = nodeEntry('main', 'main-process/main.ts')
    environments.crash = {
      source: source('crash', 'crash/index.tsx'),
      html: { title: 'GitHub Desktop' },
      tools: {
        postcss: {
          postcssOptions: ({ resourcePath }) => ({
            plugins: resourcePath.endsWith('heroui.css') ? [tailwindcss()] : [],
          }),
        },
        rspack: { target: 'electron-renderer' },
      },
    }
    environments.cli = nodeEntry('cli', 'cli/main.ts')
    environments.highlighter = highlighter()
  }

  return {
    root,
    environments,
    mode: development ? 'development' : 'production',
    plugins: [
      pluginReact(),
      pluginSass({
        rewriteUrls: false,
        sassLoaderOptions: {
          sassOptions: {
            silenceDeprecations: ['import', 'global-builtin', 'color-functions'],
          },
        },
      }),
    ],
    source: { define: appInfo.getReplacements() },
    output: {
      distPath: { root: 'out', js: '', jsAsync: '', css: '', cssAsync: '' },
      filenameHash: false,
      cleanDistPath: !serve,
      sourceMap: { js: 'source-map', css: true },
      assetPrefix: './',
      injectStyles: development,
      externals: distInfo.externalDependencies,
    },
    server: { host: 'localhost', port, strictPort: true, publicDir: false },
    dev: { cliShortcuts: false, assetPrefix: './' },
    splitChunks: false,
    performance: { printFileSize: false },
  }
}

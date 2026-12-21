import { rspack, type Rspack, type RsbuildPlugin } from '@rsbuild/core'
import { createRequire } from 'node:module'
import { dirname, join, relative } from 'node:path'

export const nativeAddonRule: Rspack.RuleSetRule = {
  test: /\.node$/,
  type: 'javascript/auto',
  loader: join(import.meta.dirname, 'native-addon-loader.mjs'),
}

/** Resolve the requested binary eagerly and exclude other platforms. */
export function getKoffiConfig(
  nodeModulesRoot: string,
  platform: NodeJS.Platform,
  arch: string
) {
  const target = `@koromix/koffi-${platform}-${arch}`
  const resolveFromApp = createRequire(join(nodeModulesRoot, '..', 'package.json'))
  const entry = resolveFromApp.resolve(target)
  return {
    // Koffi's ESM entry uses createRequire(import.meta.url) for native imports.
    module: {
      rules: [
        {
          test: /[\\/]koffi[\\/].*static\.js$/,
          parser: { createRequire: true },
        },
      ],
    },
    resolve: { alias: { [`${target}$`]: entry } },
    plugins: [
      // Electron runs the bundle as a regular script, not an ES module.
      new rspack.DefinePlugin({ 'import.meta.dirname': '__dirname' }),
      new rspack.IgnorePlugin({
        checkResource: request =>
          request.startsWith('@koromix/koffi-') && request !== target,
      }),
    ],
  }
}

/** Adapt the SDK and its native runtime to Electron's script context. */
export function copilotRendererPlugin(): RsbuildPlugin {
  const shim = join(
    import.meta.dirname,
    '../app/src/lib/copilot/renderer-async-hooks.ts'
  )
  return {
    name: 'desktop:copilot-renderer',
    setup(api) {
      // Replace the import before Rspack externalizes Node built-ins.
      api.transform(
        {
          test: /[\\/]@github[\\/]copilot-sdk[\\/].*\.js$/,
          codeFilter: /node:async_hooks/,
        },
        ({ code, resourcePath }) => {
          const path = relative(dirname(resourcePath), shim).replaceAll('\\', '/')
          return code.replace(/(['"])node:async_hooks\1/g, JSON.stringify(path))
        }
      )

      // Resolve runtime files next to the packaged app. Leave Koffi's static
      // imports to Rspack so it can still discover the target binary.
      api.transform(
        {
          test: /[\\/](?:koffi[\\/]src[\\/]koffi[\\/]index|@github[\\/]copilot-sdk[\\/]dist[\\/]runtimeArtifacts)\.js$/,
          codeFilter: /import\.meta\.url/,
        },
        ({ code }) => code.replaceAll('import.meta.url', '__filename')
      )
    },
  }
}

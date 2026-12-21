import { createRsbuild } from '@rsbuild/core'
import { desktopConfig } from '../app/rsbuild.config.mjs'

const rsbuild = await createRsbuild({ config: desktopConfig('build') })
const build = await rsbuild.build()
await build.close()

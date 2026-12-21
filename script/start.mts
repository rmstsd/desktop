import { once } from 'node:events'
import app from './run.js'

async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    return
  }

  const { createRsbuild } = await import('@rsbuild/core')
  const { desktopConfig } = await import('../app/rsbuild.config.mjs')
  const rsbuild = await createRsbuild({ config: desktopConfig('serve') })
  const { server } = await rsbuild.startDevServer()
  return server
}

const server = await startServer()
try {
  const child = app.run({ stdio: 'inherit' })
  if (!child) {
    const mode = server ? 'dev' : 'prod'
    throw new Error(`Missing Desktop executable. Run npm run build:${mode} first.`)
  }
  const [code] = await once(child, 'close')
  process.exitCode = code ?? 1
} finally {
  await server?.close()
}

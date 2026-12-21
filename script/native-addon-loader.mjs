import { basename } from 'node:path'

export const raw = true

// Electron loads native code from disk, even when JS is served over HTTP.
export default function nativeAddonLoader(content) {
  const name = basename(this.resourcePath)
  this.emitFile(name, content)
  return `process.dlopen(module, __dirname + '/' + ${JSON.stringify(name)})`
}

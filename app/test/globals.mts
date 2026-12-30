import 'fake-indexeddb/auto'
import 'global-jsdom/register'
import { registerHooks } from 'node:module'
import { mock } from 'node:test'

// Run Monaco's real widgets in jsdom. Node doesn't load their bundled styles
// and global-jsdom doesn't expose the window event methods on globalThis.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      context.parentURL?.includes('/monaco-editor/') &&
      specifier.endsWith('.css')
    ) {
      return {
        url: new URL('./empty-style.mjs', import.meta.url).href,
        shortCircuit: true,
      }
    }
    return nextResolve(specifier, context)
  },
})
Object.assign(globalThis, {
  addEventListener: window.addEventListener.bind(window),
  removeEventListener: window.removeEventListener.bind(window),
})

// React Aria chooses its input event listeners when modules are loaded.
// jsdom lacks PointerEvent in this version.
if (typeof window.PointerEvent === 'undefined') {
  class TestPointerEvent extends window.MouseEvent {
    readonly pointerType: string
    readonly pointerId: number
    readonly isPrimary: boolean
    constructor(type: string, options: PointerEventInit = {}) {
      super(type, options)
      this.pointerType = options.pointerType ?? 'mouse'
      this.pointerId = options.pointerId ?? 1
      this.isPrimary = options.isPrimary ?? true
    }
  }
  Object.assign(window, { PointerEvent: TestPointerEvent })
  Object.assign(globalThis, { PointerEvent: TestPointerEvent })
}

// Tests run without Rsbuild, so define the build-time constants here.
const packageInfo = await import('../package.json')

Object.assign(globalThis, {
  __DEV__: false,
  __TEST__: true,
  __DEV_SECRETS__: false,
  __APP_NAME__: packageInfo.productName,
  __APP_VERSION__: packageInfo.version,
  __RELEASE_CHANNEL__: 'development',
  __UPDATES_URL__: '',
  __CHANGELOG_URL__:
    'https://central.github.com/deployments/desktop/desktop/changelog.json',
  __SHA__: 'test',
  __DARWIN__: process.platform === 'darwin',
  __WIN32__: process.platform === 'win32',
  __LINUX__: process.platform === 'linux',
  log: {
    error: () => {},
    warn: () => {},
    info: () => {},
    debug: () => {},
  },
})

mock.module('electron', {
  namedExports: {
    shell: {
      // Consumed through `app-shell`'s `openPath`, which binds this eagerly at
      // import time, so it has to exist here for tests to be able to mock it.
      openPath: async () => '',
    },
    ipcRenderer: {
      invoke: mock.fn(async () => {}),
      send: mock.fn(),
      on: mock.fn(x => {}),
    },
  },
})

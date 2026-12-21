import 'fake-indexeddb/auto'
import 'global-jsdom/register'
import { mock } from 'node:test'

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
      on: mock.fn(x => {}),
    },
  },
})

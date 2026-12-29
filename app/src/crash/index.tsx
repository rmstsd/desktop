import '../ui/styles/app.css'
import '../ui/styles/layout.css'
import '../ui/styles/theme.css'
import { ConfigProvider } from 'antd'
import { createRoot } from 'react-dom/client'

import { CrashApp } from './crash-app'
import {
  desktopConfigProviderProps,
  desktopThemeClass,
} from '../ui/lib/antd-theme'

if (!process.env.TEST_ENV) {
  // Load styles only when running the bundled app.
  require('antd/dist/reset.css')
}

document.body.classList.add(`platform-${process.platform}`, desktopThemeClass)

const container = document.createElement('div')
container.id = 'desktop-crash-container'
container.className = 'desktop-crash-container'
document.body.appendChild(container)

createRoot(container).render(
  <ConfigProvider {...desktopConfigProviderProps}>
    <CrashApp />
  </ConfigProvider>
)

import '../ui/styles/app.css'
import '../ui/styles/layout.css'
import '../ui/styles/theme.css'
import { ConfigProvider } from 'antd'
import zhCN from 'antd/locale/zh_CN'
import { createRoot } from 'react-dom/client'

import { CrashApp } from './crash-app'
import { antdTheme, getPopupContainer } from '../ui/lib/antd-theme'

if (!process.env.TEST_ENV) {
  // Load styles only when running the bundled app.
  require('antd/dist/reset.css')
}

document.body.classList.add(`platform-${process.platform}`)

const container = document.createElement('div')
container.id = 'desktop-crash-container'
document.body.appendChild(container)

createRoot(container).render(
  <ConfigProvider
    theme={antdTheme}
    locale={zhCN}
    getPopupContainer={getPopupContainer}
  >
    <CrashApp />
  </ConfigProvider>
)

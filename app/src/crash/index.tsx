import '../../styles/heroui.css'
import { createRoot } from 'react-dom/client'

import { CrashApp } from './crash-app'

if (!process.env.TEST_ENV) {
  // Load styles only when running the bundled app.
  require('./styles/crash.scss')
}

document.body.classList.add(`platform-${process.platform}`)

const container = document.createElement('div')
container.id = 'desktop-crash-container'
document.body.appendChild(container)

createRoot(container).render(<CrashApp />)

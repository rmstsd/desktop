/**
 * E2E tests for GitHub Desktop using Playwright + Electron.
 *
 * These tests launch the real production-built app, interact with it
 * via Playwright, and verify core functionality end-to-end. Video and
 * trace recording behavior is configured in the shared Electron fixtures
 * (see ./e2e-fixtures), not directly in playwright.config.ts.
 */

import {
  test,
  expect,
  controlMockServer,
  getMockRequests,
  dismissMoveToApplicationsDialog,
  terminateWindowsUpdaterProcesses,
} from './e2e-fixtures'
import {
  smokeRepoFileContents,
  smokeRepoFileName,
  smokeRepoPath,
  getSmokeRepoCurrentBranch,
  getSmokeRepoHeadMessage,
  getSmokeRepoStatus,
} from './test-helpers'
import { getVersion } from '../../package-info'
import type { Locator, Page } from '@playwright/test'

// All tests run sequentially in the same Electron session.
test.describe.configure({ mode: 'serial' })

// Wait for the modal to become visible and restore focus.
async function openDialog(page: Page, trigger: Locator) {
  await Promise.all([
    page.evaluate(
      () =>
        new Promise<void>(resolve => {
          document.addEventListener('dialog-appeared', () => resolve(), {
            once: true,
          })
        })
    ),
    trigger.click(),
  ])
}

async function failIfAppErrorDialogIsVisible(page: Page) {
  const appErrorDialog = page.locator('dialog#app-error')
  const isVisible = await appErrorDialog.isVisible().catch(() => false)

  if (!isVisible) {
    return
  }

  const title =
    (await appErrorDialog.locator('.dialog-header h1').textContent()) ?? ''
  const description =
    (await page
      .locator('#app-error-description')
      .textContent()
      .catch(() => null)) ?? ''

  throw new Error(
    `App error dialog blocked the E2E flow. Title: ${title.trim()} Description: ${description.trim()}`
  )
}

function isMockUpdateRequest(url: string) {
  return (
    url.includes('/update') ||
    url.includes('/RELEASES') ||
    url.endsWith('.nupkg') ||
    url.startsWith('/download/')
  )
}

function getReleaseChannelForE2E() {
  const configuredChannel = process.env.RELEASE_CHANNEL

  if (configuredChannel !== undefined) {
    return configuredChannel
  }

  const version = getVersion()

  if (version.includes('test')) {
    return 'test'
  }

  if (version.includes('beta')) {
    return 'beta'
  }

  return 'production'
}

const releaseChannel = getReleaseChannelForE2E()
const shouldAutoCheckForUpdatesOnLaunch =
  releaseChannel !== 'development' && releaseChannel !== 'test'

async function clickCheckForUpdatesIfAvailable(target: Page | Locator) {
  const checkBtn = target.locator('.about-check-updates button')

  if (
    (await checkBtn.isVisible().catch(() => false)) &&
    (await checkBtn.isEnabled().catch(() => false))
  ) {
    await checkBtn.click()
  }
}

// ── Smoke tests ─────────────────────────────────────────────────────

test.describe('GitHub Desktop - App Launch', () => {
  test('should launch, complete welcome flow, commit, and switch branches', async ({
    mainWindow: page,
  }) => {
    // Wait for the React app to mount
    await page.waitForFunction(
      () =>
        (document.getElementById('desktop-app-container')?.innerHTML.length ??
          0) > 100,
      null,
      { timeout: 30000 }
    )

    // ── Welcome flow ────────────────────────────────────────────────
    const skipButton = page.getByRole('button', { name: '跳过此步骤' })
    await skipButton.waitFor({ state: 'visible', timeout: 30000 })
    await skipButton.click()

    const nameInput = page.getByLabel('姓名', { exact: true })
    await nameInput.waitFor({ state: 'visible', timeout: 15000 })
    if ((await nameInput.inputValue()) === '') {
      await nameInput.fill('GitHub Desktop E2E')
    }

    const emailInput = page.getByLabel('邮箱', { exact: true })
    if ((await emailInput.inputValue()) === '') {
      await emailInput.fill('desktop-e2e@example.com')
    }

    const author = `${await nameInput.inputValue()} <${await emailInput.inputValue()}>`
    await expect(page.getByText(author, { exact: true })).toBeVisible()
    await page.getByRole('button', { name: '完成' }).click()
    await page.waitForSelector('#welcome', { state: 'hidden', timeout: 15000 })

    await dismissMoveToApplicationsDialog(page)

    // ── Repository view ─────────────────────────────────────────────
    const repoFile = page
      .locator(`//*[contains(normalize-space(), "${smokeRepoFileName}")]`)
      .first()
    const addButton = page.getByRole('button', {
      name: '添加本地仓库…',
    })
    const addRepositoryDialog = page.locator('dialog#add-existing-repository')

    await Promise.race([
      repoFile.waitFor({ state: 'visible', timeout: 15000 }).catch(() => {}),
      addRepositoryDialog
        .waitFor({ state: 'visible', timeout: 15000 })
        .catch(() => {}),
      addButton.waitFor({ state: 'visible', timeout: 15000 }).catch(() => {}),
    ])

    await failIfAppErrorDialogIsVisible(page)

    if (!(await repoFile.isVisible().catch(() => false))) {
      if (!(await addRepositoryDialog.isVisible().catch(() => false))) {
        await addButton.click()
      }

      await addRepositoryDialog.waitFor({ state: 'visible', timeout: 15000 })
      const pathInput = addRepositoryDialog.getByLabel('本地路径')
      await pathInput.waitFor({ state: 'visible', timeout: 15000 })
      if ((await pathInput.inputValue()) !== smokeRepoPath) {
        await pathInput.fill(smokeRepoPath)
      }
      await addRepositoryDialog
        .getByRole('button', { name: '添加仓库' })
        .click()
    }

    await repoFile.waitFor({ state: 'visible', timeout: 15000 })

    if (process.platform === 'win32') {
      const menuBar = page.locator('#app-menu-bar')
      await test.step('File menu fits its items and closes on a click below', async () => {
        await menuBar.getByRole('menuitem', { name: '文件' }).click()
        const foldout = menuBar.locator('.foldout')
        const pane = foldout.locator('.menu-pane')
        await expect(pane).toBeVisible()
        // Keep the desktop menu compact when the theme changes.
        const rowHeight = await pane.locator('.menu-item').first().evaluate(
          el => el.getBoundingClientRect().height
        )
        expect(rowHeight).toBeGreaterThan(0)
        expect(rowHeight).toBeLessThanOrEqual(40)
        const bounds = await pane.evaluate(el => {
          const { x, bottom } = el.getBoundingClientRect()
          return { x, bottom, height: el.clientHeight }
        })
        expect(await foldout.evaluate(el => el.clientHeight)).toBe(bounds.height)
        await page.mouse.click(bounds.x + 10, bounds.bottom + 6)
        await expect(foldout).toBeHidden()
      })

      await test.step('Settings dropdown stays inside the active window', async () => {
        await menuBar.getByRole('menuitem', { name: '文件' }).click()
        await openDialog(page, menuBar.getByText('选项', { exact: true }))
        const settings = page.locator('.preferences-dialog')
        await settings.getByRole('tab', { name: '外观' }).click()
        await expect(settings.getByLabel('日期格式')).toHaveCount(0)
        await expect(settings.getByLabel('时间格式')).toHaveCount(0)
        await expect(settings.getByText('优先显示绝对日期')).toHaveCount(0)
        const numberFormat = settings.getByLabel('数字格式', { exact: true })
        await settings.getByText('数字格式', { exact: true }).click()
        await expect(numberFormat).toBeFocused()
        await page.keyboard.press('ArrowDown')
        const dropdown = settings.locator('.ant-select-dropdown:visible')
        await expect(dropdown).toBeInViewport({ ratio: 1 })
        await page.keyboard.press('Escape')
        await expect(dropdown).toBeHidden()
        await expect(numberFormat).toBeFocused()

        // A popup attached to the modal must also accept pointer events.
        await settings.getByLabel('差异视图制表符宽度').press('ArrowDown')
        await dropdown.getByRole('option', { name: '8', exact: true }).click()
        await expect(settings.locator('.diff-tab-size-field')).toContainText('8')
        await settings.getByRole('button', { name: '取消' }).click()
        await expect(settings).toBeHidden()
      })

      await test.step('Cancelling discard keeps all working changes', async () => {
        const branchMenu = menuBar.getByRole('menuitem', {
          name: '分支',
          exact: true,
        })
        const discard = menuBar.getByText('丢弃所有更改', { exact: true })
        const dialog = page.locator('dialog#discard-changes')
        const cancel = dialog.getByRole('button', { name: '取消' })
        const status = getSmokeRepoStatus()
        expect(status).toContain(smokeRepoFileName)

        for (const action of ['Enter', 'Space', 'Escape', 'click']) {
          await branchMenu.click()
          await openDialog(page, discard)
          await expect(cancel).toBeFocused()
          await expect(cancel).toHaveClass(/\bbutton--secondary\b/)
          if (action === 'click') {
            await cancel.click()
          } else {
            await page.keyboard.press(action)
          }
          await expect(dialog).toBeHidden()
          expect(getSmokeRepoStatus()).toBe(status)
        }
      })
    }

    await repoFile.click()

    // ── Diff ────────────────────────────────────────────────────────
    const diffContainer = page.locator('.diff-container')
    await diffContainer.waitFor({ state: 'visible', timeout: 15000 })
    const modified = diffContainer.locator(
      '.monaco-diff-editor .modified-in-monaco-diff-editor .view-lines:not(.line-delete)'
    )
    await expect(modified).toContainText(smokeRepoFileContents, {
      timeout: 15000,
    })

    // ── Commit ──────────────────────────────────────────────────────
    const commitButton = page.locator('[aria-label="创建提交"] .commit-button')
    await commitButton.waitFor({ state: 'visible', timeout: 15000 })
    await dismissMoveToApplicationsDialog(page)
    await commitButton.click()

    await expect
      .poll(() => getSmokeRepoHeadMessage(), { timeout: 15000 })
      .toBe(`Create ${smokeRepoFileName}`)
    await expect.poll(() => getSmokeRepoStatus(), { timeout: 15000 }).toBe('')

    // ── Create branch ───────────────────────────────────────────────
    const initialBranch = getSmokeRepoCurrentBranch()
    const smokeBranch = 'smoke-branch'
    const sidebar = page.locator('.branch-sidebar')
    const currentBranch = sidebar.locator('.branch-entry.current .branch-name')

    await dismissMoveToApplicationsDialog(page)
    await expect(currentBranch).toHaveText(initialBranch)
    await expect(
      page.locator('#desktop-app-toolbar .branch-button')
    ).toHaveCount(0)
    await expect(
      page.locator('#desktop-app-toolbar .repository-picker')
    ).toHaveCount(0)
    await page
      .locator('#desktop-app-toolbar')
      .getByRole('button', { name: '新建分支' })
      .click()

    const createBranchDialog = page.locator('#create-branch')
    await createBranchDialog.waitFor({ state: 'visible', timeout: 15000 })
    const branchNameInput = createBranchDialog.locator('input').first()
    await branchNameInput.evaluate((el, value) => {
      const input = el as HTMLInputElement
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value'
      )?.set?.call(input, value)
      input.dispatchEvent(new Event('input', { bubbles: true }))
      input.dispatchEvent(new Event('change', { bubbles: true }))
    }, smokeBranch)

    await createBranchDialog.getByRole('button', { name: '创建分支' }).click()

    await expect
      .poll(() => getSmokeRepoCurrentBranch(), { timeout: 15000 })
      .toBe(smokeBranch)

    // ── Switch back ─────────────────────────────────────────────────
    await dismissMoveToApplicationsDialog(page)
    await expect(currentBranch).toHaveText(smokeBranch)
    const initialBranchRow = sidebar
      .locator('.branch-entry')
      .filter({ has: page.getByText(initialBranch, { exact: true }) })
    await expect(initialBranchRow.getByRole('button')).toHaveCount(0)
    await initialBranchRow.dblclick()

    await expect
      .poll(() => getSmokeRepoCurrentBranch(), { timeout: 15000 })
      .toBe(initialBranch)
    await expect(currentBranch).toHaveText(initialBranch)
    await expect.poll(() => getSmokeRepoStatus(), { timeout: 15000 }).toBe('')

    await test.step('History file list fits below its toolbar', async () => {
      await page.locator('#history-tab').click()
      const pane = page.locator('.commit-files-pane')
      for (const view of ['树形', '列表']) {
        await pane.getByText(view, { exact: true }).click()
        await expect(
          pane.locator('.committed-file-entry').first()
        ).toBeVisible()
        const overflow = await pane.evaluate(
          el => el.scrollHeight - el.clientHeight
        )
        expect(overflow).toBeLessThanOrEqual(1)
      }
      await page.locator('#changes-tab').click()
    })
  })
})

// ── Auto-update tests ───────────────────────────────────────────────

test.describe('Auto-update', () => {
  test.skip(
    process.platform === 'win32' && !process.env.DESKTOP_E2E_APP_PATH,
    'Windows auto-update requires an installed Squirrel app, not a packaged app directory.'
  )

  test.describe('startup update check', () => {
    test('sends an update check to the mock server on launch', async ({
      mockServer,
    }) => {
      test.skip(
        !shouldAutoCheckForUpdatesOnLaunch,
        `Startup update checks are disabled for the ${releaseChannel} channel.`
      )

      await expect
        .poll(
          async () => {
            const reqs = await getMockRequests()
            return reqs.some(r => isMockUpdateRequest(r.url))
          },
          { timeout: 30000, intervals: [1000] }
        )
        .toBe(true)
    })

    test('does not show update banner when no update is available', async ({
      mainWindow: page,
    }) => {
      const banner = page.locator('#update-available')
      await expect(banner).not.toBeVisible()
    })
  })

  test.describe('About dialog', () => {
    test('shows the current version', async ({ mainWindow: page }) => {
      await page.evaluate(() => {
        require('electron').ipcRenderer.emit('menu-event', {}, 'show-about')
      })

      const aboutDialog = page.locator('#about')
      await aboutDialog.waitFor({ state: 'visible', timeout: 5000 })

      const versionText = await aboutDialog
        .locator('.selectable-text')
        .textContent()
      expect(versionText).toMatch(/版本 \d+\.\d+\.\d+/)
    })

    test('shows up-to-date status after no-update check', async ({
      mainWindow: page,
    }) => {
      if (!shouldAutoCheckForUpdatesOnLaunch) {
        await clickCheckForUpdatesIfAvailable(page)
      }

      const updateStatus = page.locator('#about .about-update-status')
      await updateStatus.waitFor({ state: 'visible', timeout: 10000 })
      await expect
        .poll(
          async () => {
            return ((await updateStatus.textContent()) ?? '').toLowerCase()
          },
          { timeout: 15000, intervals: [1000] }
        )
        .toContain('已是最新版本')
    })

    test('closes the About dialog', async ({ mainWindow: page }) => {
      await page.locator('#about button[type="submit"]').click()
      await page.locator('#about').waitFor({ state: 'hidden', timeout: 5000 })
    })
  })

  test.describe('update available', () => {
    test('switches mock server to return an update', async ({}) => {
      await controlMockServer('reset-requests')
      await controlMockServer('set-behavior/update-available')
      const behavior = await controlMockServer('behavior')
      expect(behavior).toBe('update-available')
    })

    test('triggers an update check and the app processes it', async ({
      mainWindow: page,
    }) => {
      await page.evaluate(
        event => {
          require('electron').ipcRenderer.emit('menu-event', {}, event)
        },
        process.platform === 'win32' ? 'check-for-updates' : 'show-about'
      )

      const aboutDialog = page.locator('#about')
      await aboutDialog.waitFor({ state: 'visible', timeout: 5000 })

      if (process.platform !== 'win32') {
        await clickCheckForUpdatesIfAvailable(aboutDialog)
      }

      // Wait for status change
      const updateStatus = aboutDialog.locator('.about-update-status')
      await expect
        .poll(
          async () => {
            if (!(await updateStatus.isVisible().catch(() => false))) {
              return ''
            }
            return ((await updateStatus.textContent()) ?? '').toLowerCase()
          },
          { timeout: 15000, intervals: [1000] }
        )
        .toMatch(/正在检查更新|正在下载更新|更新已下载/)

      if (process.platform === 'win32') {
        const progress = aboutDialog.locator('.about-download-progress')
        await expect(progress).toContainText('25%', { timeout: 15000 })
        await expect(progress).toContainText('1 MiB / 4 MiB')
      }

      // Close dialog
      await page.locator('#about button[type="submit"]').click()
      await aboutDialog
        .waitFor({ state: 'hidden', timeout: 5000 })
        .catch(() => {})
    })

    test('sent update check requests to the mock server', async ({}) => {
      await expect
        .poll(
          async () => {
            const reqs = await getMockRequests()
            return reqs.filter(
              r => r.method === 'GET' && isMockUpdateRequest(r.url)
            ).length
          },
          { timeout: 15000, intervals: [1000] }
        )
        .toBeGreaterThanOrEqual(1)
    })

    test('shows installing-update warning when quitting during download', async ({
      mainWindow: page,
    }) => {
      await page.evaluate(() => {
        require('electron').ipcRenderer.emit('menu-event', {}, 'show-about')
      })

      const aboutDialog = page.locator('#about')
      await aboutDialog.waitFor({ state: 'visible', timeout: 5000 })

      await clickCheckForUpdatesIfAvailable(aboutDialog)

      const updateStatus = aboutDialog.locator('.about-update-status')
      await expect
        .poll(
          async () => {
            if (!(await updateStatus.isVisible().catch(() => false))) {
              return ''
            }

            return ((await updateStatus.textContent()) ?? '').toLowerCase()
          },
          { timeout: 15000, intervals: [1000] }
        )
        .toContain('正在下载更新')

      if (process.platform === 'win32') {
        await expect(updateStatus).toContainText('25%')
      }

      await page.locator('#about button[type="submit"]').click()
      await aboutDialog
        .waitFor({ state: 'hidden', timeout: 5000 })
        .catch(() => {})

      await page.evaluate(() => {
        require('electron').ipcRenderer.send('quit-app')
      })

      const dialog = page.locator('#installing-update')
      await dialog.waitFor({ state: 'visible', timeout: 5000 })

      await expect(dialog.locator('.updating-message')).toContainText(
        'Do not close GitHub Desktop while the update is in progress'
      )

      // Reset mock and trigger quit again to test Quit Anyway
      await controlMockServer('set-behavior/no-update')
      await controlMockServer('reset-requests')

      await page.evaluate(() => {
        require('electron').ipcRenderer.send('quit-app')
      })

      const quitBtn = dialog.locator(
        '.button-group.destructive button[type="button"]'
      )
      await quitBtn.waitFor({ state: 'visible', timeout: 5000 })

      // Save the trace now — the next click will kill the app and make
      // the browser context unavailable for the fixture teardown.
      const tracePath = require('path').join(
        __dirname,
        '..',
        '..',
        '..',
        'playwright-videos',
        `trace-${Date.now()}.zip`
      )
      await page
        .context()
        .tracing.stop({ path: tracePath })
        .catch(() => {})

      // Get PID before quitting so we can verify the process exits
      const rendererPid: number = await page.evaluate(() => process.pid)

      await quitBtn.click()

      // Poll the OS to confirm the renderer process exited
      await expect
        .poll(
          () => {
            try {
              process.kill(rendererPid, 0)
              return false
            } catch {
              return true
            }
          },
          { timeout: 10000, intervals: [200] }
        )
        .toBe(true)

      terminateWindowsUpdaterProcesses()
    })
  })
})

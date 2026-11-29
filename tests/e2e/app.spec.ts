import { expect, test } from '@playwright/test'
import { createUserDataDir, launchReader, removeUserDataDir } from './helpers'

let userDataDir: string

test.beforeEach(async () => {
  userDataDir = await createUserDataDir()
})

test.afterEach(async () => {
  await removeUserDataDir(userDataDir)
})

test('starts with the library open and no papers', async () => {
  const { app, page } = await launchReader(userDataDir)

  // 论文库标题已移除，活动栏按钮作为书库入口仍然可用
  await expect(page.getByRole('button', { name: '论文库' })).toBeVisible()
  await expect(page.getByText('暂无论文')).toBeVisible()
  // 没有打开论文时不显示阅读区
  await expect(page.locator('main')).toHaveCount(0)

  await app.close()
})

test('removes the title bar strip when the window enters fullscreen', async () => {
  test.skip(process.platform !== 'darwin', 'macOS fullscreen behavior')

  const { app, page } = await launchReader(userDataDir)
  const root = page.locator('.app-drag')
  await expect(root).toHaveClass(/pt-10/)

  // macOS 的 setFullScreen 依赖窗口能成为前台窗口；某些本地会话里
  // Playwright 启动的窗口无法被激活，系统会直接忽略全屏请求。
  const focused = await app.evaluate(async ({ BrowserWindow, app: electronApp }) => {
    const window = BrowserWindow.getAllWindows()[0]
    electronApp.focus({ steal: true })
    window.show()
    window.focus()
    await new Promise((resolve) => setTimeout(resolve, 500))
    return window.isFocused()
  })

  if (!focused) {
    // 退化为主进程发送同一个 IPC 事件，仍然覆盖 preload → AppShell 的接线
    await app.evaluate(({ BrowserWindow }) => {
      BrowserWindow.getAllWindows()[0].webContents.send('window:fullscreen-changed', true)
    })
    await expect(root).toHaveClass(/pt-2/, { timeout: 5_000 })
    await app.evaluate(({ BrowserWindow }) => {
      BrowserWindow.getAllWindows()[0].webContents.send('window:fullscreen-changed', false)
    })
    await expect(root).toHaveClass(/pt-10/, { timeout: 5_000 })
    await app.close()
    return
  }

  await app.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0].setFullScreen(true)
  })
  await expect(root).toHaveClass(/pt-2/, { timeout: 15_000 })

  await app.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0].setFullScreen(false)
  })
  await expect(root).toHaveClass(/pt-10/, { timeout: 15_000 })

  await app.close()
})

test('opens and closes the settings dialog', async () => {
  const { app, page } = await launchReader(userDataDir)

  await page.getByRole('button', { name: '设置' }).click()
  const dialog = page.getByRole('dialog', { name: '设置' })
  await expect(dialog).toBeVisible()

  await dialog.getByRole('button', { name: '关闭' }).click()
  await expect(dialog).toBeHidden()

  await app.close()
})

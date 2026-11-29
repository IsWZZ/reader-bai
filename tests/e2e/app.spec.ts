import { expect, test } from '@playwright/test'
import { join } from 'node:path'
import { createUserDataDir, launchReader, readJsonFile, removeUserDataDir } from './helpers'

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

test('requires an AI profile before the app can be used', async () => {
  let reader = await launchReader(userDataDir, { seedAi: false })
  const setup = reader.page.getByRole('dialog', { name: '欢迎使用 reader-bai' })
  await expect(setup).toBeVisible()
  // 必须配置完成才能关闭：没有关闭按钮，Esc 也不会关掉
  await expect(setup.getByRole('button', { name: '关闭' })).toHaveCount(0)
  await reader.page.keyboard.press('Escape')
  await expect(setup).toBeVisible()

  // DeepSeek 官网入口交给系统浏览器打开，不在应用内导航
  await reader.app.evaluate(({ shell }) => {
    const opened: string[] = []
    ;(globalThis as { __openedUrls?: string[] }).__openedUrls = opened
    shell.openExternal = (async (url: string) => {
      opened.push(url)
    }) as unknown as typeof shell.openExternal
  })
  await setup.getByRole('link', { name: '打开 DeepSeek 开放平台' }).click()
  await expect
    .poll(() =>
      reader.app.evaluate(() => (globalThis as { __openedUrls?: string[] }).__openedUrls ?? [])
    )
    .toEqual(['https://platform.deepseek.com/usage'])

  await setup.getByRole('button', { name: '新增模型' }).click()
  await setup.locator('#ai-base-url').fill('https://api.example.com/v1')
  await setup.locator('#ai-model').fill('e2e-model')
  await setup.locator('#ai-api-key').fill('sk-e2e-setup')
  await setup.getByRole('button', { name: '保存' }).click()

  // 保存成功后弹窗自动关闭，应用可以正常使用
  await expect(setup).toBeHidden()
  await expect(reader.page.getByRole('button', { name: '论文库' })).toBeVisible()

  const stored = await readJsonFile<{
    ai: { profiles: { id: string; model: string }[]; activeId: string }
  }>(join(userDataDir, 'Userdata', 'settings.json'))
  expect(stored?.ai.profiles[0]?.model).toBe('e2e-model')
  expect(stored?.ai.activeId).toBe(stored?.ai.profiles[0]?.id)
  await reader.app.close()

  // 重启后已配置，不再弹出
  reader = await launchReader(userDataDir)
  await expect(reader.page.getByRole('dialog', { name: '欢迎使用 reader-bai' })).toBeHidden()
  await reader.app.close()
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

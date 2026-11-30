import { app, BrowserWindow, dialog } from 'electron'
import { mkdir } from 'fs/promises'
import { join } from 'path'
import { electronApp, optimizer } from '@electron-toolkit/utils'
import { createLibraryCapability } from '@capabilities/library/main'
import { createTranslationModule } from '@capabilities/translation/main'
import { createAiRequester } from './ai/request'
import { createSettingsStore } from './settings/settings-store'
import { createUserDataPaths } from './settings/base-dir'
import { createWindow } from './window'
import { registerAppIpc } from './ipc/app'
import { registerCacheIpc } from './ipc/cache'
import { registerSettingsIpc } from './ipc/settings'
import { registerWindowIpc } from './ipc/window'

// 平台外壳：只负责应用生命周期、平台服务与能力装配。
app.whenReady().then(async () => {
  // 1. 设置软件和操作系统层面的内容
  // Set app user model id for windows
  // 告诉操作系统，当前运行的进程属于哪一个软件
  electronApp.setAppUserModelId('com.readerbai.app')

  // Default open or close DevTools by F12 in development
  // and ignore CommandOrControl + R in production.
  // see https://github.com/alex8088/electron-toolkit/tree/master/packages/utils
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // 2.创建用户数据目录，存放用户数据
  // 构建根目录
  const userData = app.getPath('userData')
  const paths = createUserDataPaths(userData)
  try {
    await mkdir(paths.dataRoot, { recursive: true })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    dialog.showErrorBox(
      '无法创建用户数据目录',
      `应用无法创建 ${paths.dataRoot}，将退出以避免读写不完整的数据。\n\n${message}`
    )
    app.quit()
    return
  }

  // 2.1 阅读本地的设置文件 settings.json
  const settings = createSettingsStore(paths.settingsFile, paths.papersDirectory)
  // 单次 AI 请求：翻译宿主和论文解析共用，Key 只在这里解密
  // 构建的ai接口，并不是维护的json文件
  const requester = createAiRequester(settings)
  // 书库、阅读数据和标注属于必选能力；只通过平台注入的服务访问外部资源
  const libraryCapability = createLibraryCapability({
    paths,
    settings,
    requester
  })
  // 翻译逻辑跑在独立的 utilityProcess 里；IPC 先注册，进程在活动栏点击时才启动
  const translationModule = createTranslationModule({
    hostScript: join(__dirname, 'translation-host.js'),
    requester,
    onLog: (message) => console.warn(`[translation] ${message}`)
  })

  // 3. 注册 IPC 通道(需要在构建窗口前完成注册)
  registerAppIpc({ paths, getUninstallData: () => libraryCapability.getUninstallData() })
  registerCacheIpc() // 清理缓存的ipc
  registerSettingsIpc(settings)
  registerWindowIpc()
  libraryCapability.registerIpc()
  translationModule.registerIpc()

  // 4. 构建窗口
  createWindow()

  app.on('before-quit', () => {
    void translationModule.deactivate()
  })

  app.on('activate', function () {
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

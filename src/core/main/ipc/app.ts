import { app, ipcMain, session } from 'electron'
import { clearAppData } from '../settings/app-uninstall'
import { clearElectronCaches } from '../utils/cache'
import type { UserDataPaths } from '../settings/base-dir'

export interface AppIpcDependencies {
  paths: UserDataPaths
  /** 能力提供卸载时需要清理的论文副本和目录；平台不直接认识书库数据 */
  getUninstallData: () => Promise<{ libraryDirectory: string; paperPaths: string[] }>
}

/** 应用级维护操作：卸载前清理本机数据 */
export const registerAppIpc = ({ paths, getUninstallData }: AppIpcDependencies): void => {
  ipcMain.handle('app:uninstall', async () => {
    const { libraryDirectory, paperPaths } = await getUninstallData()

    await clearAppData({
      dataRoot: paths.dataRoot,
      libraryDirectory,
      paperPaths
    })

    // 数据已经清除，缓存清理失败不应阻止退出
    await Promise.allSettled([
      clearElectronCaches(session.defaultSession),
      session.defaultSession.clearStorageData()
    ])

    // 给 IPC 响应留出返回时间，再退出应用
    setTimeout(() => app.quit(), 200)
  })
}

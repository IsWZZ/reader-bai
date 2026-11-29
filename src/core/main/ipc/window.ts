import { BrowserWindow, ipcMain } from 'electron'

/** 窗口状态查询；全屏变化由 window.ts 的窗口事件主动推送 */
export const registerWindowIpc = (): void => {
  ipcMain.handle('window:isFullScreen', (event) => {
    const window = BrowserWindow.fromWebContents(event.sender)
    return window?.isFullScreen() ?? false
  })
}

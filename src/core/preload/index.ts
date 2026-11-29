import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { createLibraryApi } from '@capabilities/library/preload/api'
import { createTranslationApi } from '@capabilities/translation/preload/api'

type AppTheme = 'light' | 'dark'
/** BCP 47 风格的语言标签；支持的语言列表由渲染进程维护 */
type AppLanguage = string

/** 接口协议：openai 走 /chat/completions，anthropic 走 /v1/messages */
type AiProvider = 'openai' | 'anthropic'

interface AiProfile {
  id: string
  provider: AiProvider
  baseUrl: string
  model: string
  hasApiKey: boolean
  enabled: boolean
}

interface AiProfilePatch {
  id: string
  /** 省略时沿用该 id 原有的协议 */
  provider?: AiProvider
  baseUrl: string
  model: string
  /** 留空表示保留已保存的 Key */
  apiKey?: string
  /** 是否启用；保存整份配置列表时必须显式提供 */
  enabled: boolean
}

interface AiSettings {
  profiles: AiProfile[]
  activeId: string
}

interface LibrarySettings {
  directory: string
  autoAnalyze: boolean
}

type KeyStorage = 'encrypted' | 'plaintext'

interface AppSettings {
  theme: AppTheme
  language: AppLanguage
  ai: AiSettings
  library: LibrarySettings
  keyStorage: KeyStorage
}

interface SettingsPatch {
  theme?: AppTheme
  language?: AppLanguage
  ai?: {
    profiles?: AiProfilePatch[]
    activeId?: string
  }
  library?: {
    directory?: string
    autoAnalyze?: boolean
  }
}

// Custom APIs for renderer
const api = {
  ...createLibraryApi(ipcRenderer),
  getSettings: (): Promise<AppSettings> => ipcRenderer.invoke('settings:get'),
  updateSettings: (patch: SettingsPatch): Promise<AppSettings> =>
    ipcRenderer.invoke('settings:update', patch),
  clearCache: (): Promise<void> => ipcRenderer.invoke('cache:clear'),
  uninstallApp: (): Promise<void> => ipcRenderer.invoke('app:uninstall'),
  isFullScreen: (): Promise<boolean> => ipcRenderer.invoke('window:isFullScreen'),
  onFullScreenChange: (callback: (fullScreen: boolean) => void): (() => void) => {
    const listener = (_event: IpcRendererEvent, fullScreen: boolean): void => {
      callback(fullScreen)
    }
    ipcRenderer.on('window:fullscreen-changed', listener)
    return () => {
      ipcRenderer.removeListener('window:fullscreen-changed', listener)
    }
  },
  ...createTranslationApi(ipcRenderer)
}

// 只暴露最小接口；不向渲染进程开放 Electron、Node 或文件系统能力
contextBridge.exposeInMainWorld('api', api)

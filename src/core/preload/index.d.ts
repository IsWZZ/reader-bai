import type { LibraryApi } from '@capabilities/library/preload/api'
import type { TranslationApi } from '@capabilities/translation/preload/api'

/**
 * 平台桥接的全局类型。
 * 论文/标注等能力数据类型由能力自己的声明文件提供（见 capabilities/<id>/preload/types.d.ts）。
 */
declare global {
  type AppTheme = 'light' | 'dark'
  /** BCP 47 风格的语言标签；支持的语言列表由渲染进程维护 */
  type AppLanguage = string

  /** 接口协议：openai 走 /chat/completions，anthropic 走 /v1/messages */
  type AiProvider = 'openai' | 'anthropic'

  interface AiProfile {
    id: string
    provider: AiProvider
    baseUrl: string
    /** 服务商提供的模型名 */
    model: string
    /** 是否已在主进程保存 Key；渲染进程拿不到 Key 本身 */
    hasApiKey: boolean
    /** 禁用后不会被选中，也不能发起请求 */
    enabled: boolean
  }

  interface AiProfilePatch {
    id: string
    /** 省略时沿用该 id 原有的协议 */
    provider?: AiProvider
    baseUrl: string
    model: string
    /** 留空或省略时保留该 id 已保存的 Key；新增配置必须填写 */
    apiKey?: string
    /** 是否启用；保存整份配置列表时必须显式提供 */
    enabled: boolean
  }

  interface AiSettings {
    profiles: AiProfile[]
    /** 当前选中的配置 id，翻译使用 */
    activeId: string
  }

  interface TranslationRequest {
    requestId: string
    source: string
    profileId: string
  }

  /** 主进程流式返回的翻译增量 */
  interface TranslationChunk {
    requestId: string
    delta: string
  }

  interface LibrarySettings {
    /** 当前生效的论文库目录 */
    directory: string
    /** 导入后是否自动用 AI 解析论文信息 */
    autoAnalyze: boolean
  }

  /** 系统安全存储是否可用；不可用时 Key 会明文落盘 */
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
      /** 传入时整体替换配置列表；未提供 apiKey 的配置保留原 Key */
      profiles?: AiProfilePatch[]
      /** 只切换当前配置 */
      activeId?: string
    }
    library?: {
      /** 空字符串表示恢复默认目录 */
      directory?: string
      /** 导入后自动解析论文信息 */
      autoAnalyze?: boolean
    }
  }

  interface Api extends LibraryApi, TranslationApi {
    getSettings: () => Promise<AppSettings>
    updateSettings: (patch: SettingsPatch) => Promise<AppSettings>
    /** 清理 Electron 的 HTTP、代码和 DNS 缓存；不影响书库、标注或设置 */
    clearCache: () => Promise<void>
    /** 卸载应用：删除本地论文、标注、设置和 API Key 并退出；调用方负责先确认 */
    uninstallApp: () => Promise<void>
    /** 主窗口当前是否处于全屏 */
    isFullScreen: () => Promise<boolean>
    /** 订阅全屏状态变化，返回取消订阅函数 */
    onFullScreenChange: (callback: (fullScreen: boolean) => void) => () => void
  }

  interface Window {
    /** 平台暴露给渲染进程的全部能力；不包含 Electron/Node API */
    api: Api | undefined
  }
}

export {}

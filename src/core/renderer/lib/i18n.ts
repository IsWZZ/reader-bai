import { readonly, ref, type Ref } from 'vue'
import { en } from './locales/en'
import { zh } from './locales/zh'
import type { LocaleDefinition } from './locales/types'

export type { MessageKey } from './locales/types'

/**
 * 平台语言注册表：新增语言时在这里追加一项，能力再按需补自己的领域语言包。
 * 语言标签使用 BCP 47 风格（en、zh-Hans、pt-BR 等），设置文件只保存这个字符串。
 */
const LOCALES: LocaleDefinition[] = [
  { code: 'zh', label: '中文', messages: zh },
  { code: 'en', label: 'English', messages: en }
]

const definitions = new Map(
  LOCALES.map((definition) => [definition.code.toLowerCase(), definition])
)

export const DEFAULT_LOCALE = 'zh'

interface LocaleState {
  current: Ref<string>
}

/**
 * 语言状态必须跨模块实例共享：开发模式下改动语言包或 i18n 后，
 * Vite HMR 会用新的模块实例替换部分组件，而 Pinia store 仍持有旧闭包。
 * 如果把 ref 放在模块作用域，两份实例各自更新自己的 ref，就会出现
 * 活动栏已切换、设置弹窗仍是旧语言的状态。挂在 globalThis 上可以保证
 * 同一渲染进程内所有副本读写同一个 ref。
 */
const LOCALE_STATE_KEY = Symbol.for('reader-bai.i18n.locale-state')
const sharedGlobals = globalThis as unknown as Record<symbol, LocaleState | undefined>
const localeState = (sharedGlobals[LOCALE_STATE_KEY] ??= { current: ref(DEFAULT_LOCALE) })
const localeRef = localeState.current

/** 当前界面语言；t() 读取它会自动建立响应式依赖 */
export const locale = readonly(localeRef)

/** 供设置页渲染语言选项；标签使用各语言自己的写法 */
export const availableLocales = LOCALES.map(({ code, label }) => ({ code, label }))

/**
 * 把任意输入归一到已注册的语言：
 * - 精确匹配（en、zh-Hans）；
 * - 退到基础语言（en-US → en）；
 * - 无法识别时回到默认语言。
 */
export const normalizeLocale = (value: unknown): string => {
  const raw = typeof value === 'string' ? value.trim().toLowerCase() : ''
  if (!raw) return DEFAULT_LOCALE
  const exact = definitions.get(raw)
  if (exact) return exact.code
  const base = raw.split('-')[0]
  return definitions.get(base)?.code ?? DEFAULT_LOCALE
}

const interpolate = (template: string, params?: Record<string, string | number>): string => {
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match
  )
}

export type TranslateParams = Record<string, string | number>

/**
 * 用一组语言包创建 t()：读取平台当前语言，缺失时回退到默认语言，再回退到键名。
 * 能力在自己的 renderer/lib/i18n.ts 里用它组装领域文案，共享同一切换状态。
 */
export const createTranslator = <K extends string>(
  messages: Record<string, Record<K, string>>
): ((key: K, params?: TranslateParams) => string) => {
  return (key, params) => {
    const current = messages[localeRef.value] ?? messages[DEFAULT_LOCALE]
    const template = current?.[key] ?? messages[DEFAULT_LOCALE]?.[key] ?? key
    return interpolate(template, params)
  }
}

/** 平台自身的文案；能力文案由各自的语言包提供 */
export const t = createTranslator({ zh, en })

/**
 * 切换界面语言并同步 <html lang>。
 * 只改变显示，不写设置；持久化由 settings store 负责。
 */
export const setLocale = (value: unknown): string => {
  const next = normalizeLocale(value)
  localeRef.value = next
  if (typeof document !== 'undefined') {
    document.documentElement.lang = next
  }
  return next
}

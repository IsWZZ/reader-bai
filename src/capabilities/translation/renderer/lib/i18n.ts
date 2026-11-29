import { createTranslator } from '@renderer/lib/i18n'
import { en as coreEn } from '@renderer/lib/locales/en'
import { zh as coreZh } from '@renderer/lib/locales/zh'
import { en } from './locales/en'
import { zh } from './locales/zh'

/**
 * 翻译自己的文案加上平台公共文案（common.* 等）。
 * 当前语言由 core 的 i18n 统一维护，切换后这里的 t() 会一起更新。
 */
const zhMessages = { ...coreZh, ...zh }
const enMessages: Record<keyof typeof zhMessages, string> = { ...coreEn, ...en }

export const t = createTranslator({ zh: zhMessages, en: enMessages })

export type MessageKey = keyof typeof zhMessages

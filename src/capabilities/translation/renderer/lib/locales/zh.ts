// 翻译能力的领域文案；平台公共键（common.* 等）由 core 语言包提供。
export const zh = {
  'activity.translation': '翻译',

  'translation.panel': '翻译面板',
  'translation.title': '翻译',
  'translation.close': '关闭翻译面板',
  'translation.selectModel': '选择模型',
  'translation.moreActions': '更多操作',
  'translation.setupHint': '请先在设置 → AI 服务中添加并补全配置。',
  'translation.noEnabledHint': '所有 AI 配置都已禁用，请到设置 → AI 服务中启用一个。',
  'translation.incompleteHint': '所选 AI 服务的 Base URL、API Key 或模型不完整，请到设置中补全。',
  'translation.result': '译文',
  'translation.translating': '翻译中…',
  'translation.selectionHint': '在阅读区选中文本即可自动查看译文。',
  'translation.configHint': '请先在设置 → AI 服务中配置 Base URL、API Key 和模型',
  'translation.error.environment': '当前环境无法调用 AI 服务',
  'translation.error.translate': '翻译失败，请稍后重试',
  'translation.error.tooLong': '选中的文本过长（最多 {max} 字符）',
  'translation.error.activate': '翻译进程启动失败，请重试'
} as const

export type TranslationMessageKey = keyof typeof zh

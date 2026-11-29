/**
 * 标签配色：色板里的类名必须是完整字符串，Tailwind 才能扫描到。
 * 同一标签在任何位置都会落到同一个颜色，不额外持久化颜色字段。
 */
export const TAG_COLOR_CLASSES = [
  'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300',
  'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
  'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300',
  'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300',
  'bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300',
  'bg-teal-100 text-teal-700 dark:bg-teal-500/20 dark:text-teal-300',
  'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300',
  'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300',
  'bg-cyan-100 text-cyan-700 dark:bg-cyan-500/20 dark:text-cyan-300',
  'bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-500/20 dark:text-fuchsia-300'
] as const

/**
 * 按标签名做确定性哈希：同一个标签始终得到同一种颜色。
 * 先转小写，避免「NLP」和「nlp」显示成不同颜色。
 */
export const tagColorClass = (tag: string): string => {
  let hash = 0
  for (const char of tag.toLowerCase()) {
    hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0
  }
  return TAG_COLOR_CLASSES[hash % TAG_COLOR_CLASSES.length]
}
